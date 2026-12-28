import {
  type CadreNode, FormationRejectedError, FormationUnreachableError, revokeMember, strandMemberKeyPair,
  parseBlobRef, type StrandInstance, type StrandRow,
  StrandSeatUnobtainableError,
} from '@serfab/cadre-core';
import { attachStrandWhenWritable } from '@serfab/cadre-core/edge-node';
import { fail, ok, refusal, type Result } from '../backend/result.js';
import type { AnswerKeys } from '../backend/feedback-topics.js';
import { type PhotoStore, ScoreStrand } from '../backend/score-strand.js';
import type { FollowWrites } from '../backend/signed-rows.js';
import { Listeners } from '../app/listeners.js';
import {
  type Invitation, type JoinErrorKind, type JoinResult, type JoinStage, type LeaveResult, type ModelStatus,
  type ScoreModel, type StrandSummary, type Unsent,
} from '../app/score-model.js';
import { DeviceRecords, type KnownStrand, type TextStore } from '../app/store.js';
import { buildInviteLink, type InviteLink, parseInviteLink } from '../protocol/invite-link.js';
import { newId } from '../protocol/new-id.js';
import { foundScoreStrand, getScoreSAppConfig, inviteToStrand, leaveMembership, promote, SCORE_SAPP_ID } from './index.js';
import { createCadreClient } from '@serfab/cadre-client/sereus';
import { cadronsOf } from './cadrons.js';
import type { NodeHost } from './node-host.js';

const TABLES = [
  'App.StrandInfo', 'App.Player', 'App.Activity', 'App.ActivityEvent', 'App.ActivityRemoval', 'App.Participation',
  'App.ScoreEntry', 'App.Verification', 'App.Proof', 'App.ManagerInvite', 'App.ManagerClaim', 'App.Topic', 'App.Answer', 'Strand.Member', 'Strand.Manager',
];
/** Reads again about this often, for changes that arrive without an event: while a screen is watching, and otherwise. */
const BACKSTOP_MS = 4000;
const LIST_BACKSTOP_MS = 30_000;
const INVITATION_HOURS = 24;
const INVITATION_USES = 100;
const JOIN_PATIENCE_MS = 120_000;
const JOIN_RETRY_MS = 2500;
/** Membership changes wait for unsent scores to go first. */
const DRAIN_MS = 15_000;
/** How long leaving waits for the others at each step, before the person is offered to just forget the strand. */
const LEAVE_MS = 30_000;
const PHOTO_TIMEOUT_MS = 30_000;

const NOTHING_UNSENT: Unsent = { count: 0, items: new Set(), refused: 0, held: false };
/** After someone vanishes, the first score can take 15 s to be accepted without them (docs/Sereus.md). */
const HELD_AFTER_MS = 20_000;
const wait = (ms: number): Promise<void> => new Promise(resolve => { setTimeout(resolve, ms); });
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

interface OpenStrand {
  /** The database it was opened on. Sereus replaces it when it rebuilds the strand. */
  database: NonNullable<StrandInstance['database']>;
  strand: ScoreStrand;
}

export function createLiveModel(host: NodeHost, store: TextStore, defaultRelay: string, secrets?: TextStore): ScoreModel {
  const records = new DeviceRecords(store, secrets);
  const listeners = new Listeners();
  const cadre = createCadreClient(host.cadre);
  /** Member invitations by strand. Each names the cadrons there were when it was made. */
  const invitations = new Map<string, Invitation>();
  const open = new Map<string, OpenStrand>();
  const failed = new Set<string>();
  const attaching = new Map<string, Promise<void>>();
  const refused = new Map<string, number>();
  /** When each strand last had nothing waiting, or had something accepted. */
  const lastMoved = new Map<string, number>();
  const held = new Set<string>();
  let status: ModelStatus = { node: 'starting', connected: false };
  let summaries: readonly StrandSummary[] = [];
  let loaded: Promise<void> | null = null;
  let wired = false;

  const load = (): Promise<void> => (loaded ??= records.load().then(refreshSummaries).catch(error => { loaded = null; throw error; }));

  function refreshSummaries(): void {
    const next = records.get('strands')
      .map(({ founded: _founded, ...known }): StrandSummary => ({
        ...known, state: open.has(known.id) ? 'open' : failed.has(known.id) ? 'failed' : 'opening',
      }))
      .sort((a, b) => (a.lastActive < b.lastActive ? 1 : a.lastActive > b.lastActive ? -1 : 0));
    if (JSON.stringify(next) !== JSON.stringify(summaries)) summaries = next;
    listeners.notify();
  }

  /** Through a relay, or to any machine that isn't one, such as somebody's cadron. */
  function isConnected(): boolean {
    const node = host.node;
    if (!node) return false;
    if (node.getRelayReservationState().status === 'reserved') return true;
    const relays = host.relays().map(address => address.split('/p2p/').at(-1));
    return [node.getControlNode(), ...[...node.getStrands().values()].map(s => s.libp2pNode)]
      .some(n => n?.getConnections().some(c => !relays.includes(c.remotePeer.toString())));
  }

  function refreshStatus(change: Partial<ModelStatus> = {}): void {
    const next: ModelStatus = { ...status, ...change, connected: isConnected() };
    if (next.node !== 'failed') delete next.error;
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    listeners.notify();
  }

  async function remember(id: string, change: Partial<KnownStrand>): Promise<void> {
    const strands = records.get('strands');
    const known = strands.find(s => s.id === id) ?? { id, name: '', lastActive: new Date().toISOString() };
    const next = { ...known, ...change };
    if (JSON.stringify(next) !== JSON.stringify(known) || !strands.includes(known)) {
      await records.set('strands', [...strands.filter(s => s.id !== id), next]);
    }
    refreshSummaries();
  }

  async function dropRecord(id: string): Promise<void> {
    open.delete(id);
    failed.delete(id);
    refused.delete(id);
    await records.set('strands', records.get('strands').filter(s => s.id !== id));
    const { [id]: _keys, ...answerKeys } = records.get('answerKeys');
    if (_keys) await records.set('answerKeys', answerKeys);
    await records.set('joined', Object.fromEntries(Object.entries(records.get('joined')).filter(([, strandId]) => strandId !== id)));
    refreshSummaries();
  }

  // ── Following unsent scores and answers ─────────────────────────────────────────────────

  const queueOf = (strandId: string) => host.node?.getStrand(strandId)?.database?.offline;

  /** Finds the transaction a write made by comparing the queue before and after. Writes are taken in turn. */
  function follower(strandId: string): FollowWrites {
    let turn: Promise<unknown> = Promise.resolve();
    return (items, write) => {
      const run = async (): Promise<void> => {
        const before = new Set(queueOf(strandId)?.entries().map(e => e.transactionId));
        await write();
        const added = queueOf(strandId)?.entries().filter(e => !before.has(e.transactionId)) ?? [];
        if (!added.length) return;
        await records.set('unsent', { ...records.get('unsent'), ...Object.fromEntries(added.map(e => [e.transactionId, items])) });
        listeners.notify();
      };
      const result = turn.then(run);
      turn = result.catch(() => undefined);
      return result;
    };
  }

  const answerKeysOf = (strandId: string): AnswerKeys => ({
    get: topicId => records.get('answerKeys')[strandId]?.[topicId],
    async save(topicId, privateKey) {
      const all = records.get('answerKeys');
      await records.set('answerKeys', { ...all, [strandId]: { ...all[strandId], [topicId]: privateKey } });
    },
  });

  /** Photos go through whichever database the strand has now. */
  const photosOf = (strandId: string): PhotoStore => {
    const blobs = () => {
      const service = host.node?.getStrand(strandId)?.database?.blobs;
      if (!service) throw new Error('The strand is not open');
      return service;
    };
    return {
      async put(bytes) {
        const { ref } = await blobs().put((async function* () { yield bytes; })());
        return ref;
      },
      async get(ref) {
        const parts: Uint8Array[] = [];
        for await (const part of blobs().read(parseBlobRef(ref), { signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS) })) parts.push(part);
        const all = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
        let at = 0;
        for (const part of parts) { all.set(part, at); at += part.length; }
        return all;
      },
    };
  };

  /** Makes managers of members who used a manager invitation. Any manager's app may do it, so another may be first. */
  async function confirmManagers(strandId: string, strand: ScoreStrand): Promise<void> {
    const [managers, waiting] = await Promise.all([strand.managerKeys(), strand.waitingManagers()]);
    if (!managers.includes(strand.memberKey)) return;
    for (const key of waiting) {
      const made = await model.makeManager(strandId, key);
      if (!made.ok) console.info(`[score] could not confirm a manager: ${made.error.message}`);
    }
  }
  const confirming = new Set<string>();

  function settled(transactionId: string): void {
    const { [transactionId]: items, ...rest } = records.get('unsent');
    if (items) void records.set('unsent', rest);
  }

  /** Notices changes that stay in the queue, and when they start to move again. */
  function refreshHeld(): void {
    let changed = false;
    for (const { id } of records.get('strands')) {
      if (!queueOf(id)?.queueState().depth) lastMoved.set(id, Date.now());
      const isHeld = status.connected && Date.now() - (lastMoved.get(id) ?? Date.now()) > HELD_AFTER_MS;
      if (!lastMoved.has(id)) lastMoved.set(id, Date.now());
      if (isHeld === held.has(id)) continue;
      changed = true;
      if (isHeld) held.add(id);
      else held.delete(id);
    }
    if (changed) listeners.notify();
  }

  async function drained(strandId: string): Promise<boolean> {
    const queue = queueOf(strandId);
    if (!queue || queue.queueState().depth === 0) return true;
    return Promise.race([queue.whenDrained().then(() => true), wait(DRAIN_MS).then(() => false)]);
  }

  // ── Opening strands ─────────────────────────────────────────────────────────

  async function opened(node: CadreNode, strandId: string): Promise<ScoreStrand | null> {
    const instance = node.getStrand(strandId);
    if (!instance?.database) return null;
    const known = open.get(strandId);
    if (known?.database === instance.database) return known.strand;
    const key = await node.getControlDatabase()?.queryStrandPartyKey(strandId);
    if (!key) return null;
    const strand = new ScoreStrand(
      instance.database.getDatabase(), strandMemberKeyPair(key), newId, () => new Date().toISOString(), follower(strandId), photosOf(strandId), answerKeysOf(strandId));
    open.set(strandId, { database: instance.database, strand });
    // For the list. Sereus ends the subscription when it closes this database.
    instance.database.watchTables(TABLES, async () => {
      strand.cache.expire();
      await summarize(strandId).catch(() => undefined);
    }, { label: 'score-list', coalesceMs: 1000, backstopMs: LIST_BACKSTOP_MS, onInvalidate: table => strand.cache.changed(table) });
    strand.cache.track(TABLES);
    strand.onMembership = () => { void remember(strandId, { removed: strand.removed || undefined }); listeners.notify(); };
    failed.delete(strandId);
    return strand;
  }

  /** Updates what the list shows about a strand, from the strand itself. */
  async function summarize(strandId: string): Promise<void> {
    const strand = open.get(strandId)?.strand;
    if (!strand) return;
    const [name, activities, lastActive] = await Promise.all([strand.name(), strand.activities(), strand.lastActivity()]);
    // It may have been left while this was reading.
    if (!records.get('strands').some(s => s.id === strandId)) return;
    const activeGame = activities.find(a => !a.finished && !a.removed)?.name;
    await remember(strandId, { ...(name ? { name } : {}), activeGame, ...(lastActive ? { lastActive } : {}) });
    if (confirming.has(strandId)) return;
    confirming.add(strandId);
    try { await confirmManagers(strandId, strand); } finally { confirming.delete(strandId); }
  }

  /**
   * Opens a strand that can only be read, because this member was removed from it. Returns false if it was
   * never open here before, which means that joining was not finished. Reads nothing before saying so:
   * with nobody left to answer, a read can take minutes.
   */
  async function openedAsRemoved(strandId: string, reason: StrandSeatUnobtainableError['reason']): Promise<boolean> {
    if (reason !== 'not-admitted' || !host.node) return false;
    if (!records.get('strands').find(s => s.id === strandId)?.name) return false;
    const strand = await opened(host.node, strandId);
    if (!strand) return false;
    strand.markRemoved();
    await remember(strandId, { removed: true });
    return true;
  }

  /** Attaches a strand and waits until it can be used, however many callers ask. */
  function attach(strandRow: StrandRow, founder?: false): Promise<void> {
    const strandId = strandRow.Id;
    let work = attaching.get(strandId);
    if (!work) {
      work = (async () => {
        const node = host.node;
        if (!node) throw new Error('Sereus is not running');
        try {
          await attachStrandWhenWritable(node, {
            strandRow, sAppConfig: getScoreSAppConfig(), ...(founder === undefined ? {} : { founder }),
          });
          const strand = await opened(node, strandId);
          if (!strand) throw new Error('The strand opened without a database');
          strand.markRemoved(false);
          await remember(strandId, { removed: undefined });
          await summarize(strandId);
        } catch (error) {
          if (founder === undefined && error instanceof StrandSeatUnobtainableError && await openedAsRemoved(strandId, error.reason)) return;
          failed.add(strandId);
          refreshSummaries();
          throw error;
        }
      })().finally(() => { attaching.delete(strandId); });
      attaching.set(strandId, work);
    }
    return work;
  }

  const attachOffered = (row: StrandRow): void => {
    void attach(row).catch(error => { console.warn(`[score] strand ${row.Id} did not open: ${messageOf(error)}`); });
  };

  /** Strands this party has are offered again on every start. Listen first, then read what was already offered. */
  function wire(): void {
    if (wired) return;
    wired = true;
    host.on('strand:discovered', ({ strand }) => attachOffered(strand));
    host.on('strand:writable', ({ strandId }) => { void reopen(strandId); });
    host.on('strand:started', ({ strandId }) => { void reopen(strandId); });
    host.on('strand:queue-state', () => listeners.notify());
    // Not certain to arrive: the others stop talking to a removed member at once (docs/Sereus.md).
    host.on('strand:revoked', ({ strandId }) => open.get(strandId)?.strand.markRemoved());
    host.on('strand:seat-unobtainable', ({ strandId, reason }) => {
      if (open.has(strandId)) openedAsRemoved(strandId, reason).catch(error => console.warn(`[score] ${messageOf(error)}`));
    });
    host.on('strand:offline-status', ({ strandId, status: change }) => {
      if (change.kind === 'committed') {
        settled(change.transactionId);
        lastMoved.set(strandId, Date.now());
      }
      if (change.kind === 'failed') {
        settled(change.transactionId);
        refused.set(strandId, (refused.get(strandId) ?? 0) + 1);
        console.warn(`[score] a change was refused: ${change.reason}: ${change.error.message}`);
      }
      if (change.kind === 'committed' || change.kind === 'failed') listeners.notify();
    });
    host.onRestarted(() => { void wakeAll(); });
    setInterval(() => { refreshStatus(); refreshHeld(); }, 2000);
  }

  async function reopen(strandId: string): Promise<void> {
    const node = host.node;
    // A strand being attached for the first time is finished off by `attach`.
    if (!node || attaching.has(strandId) || !records.get('strands').some(s => s.id === strandId)) return;
    try {
      if (await opened(node, strandId)) refreshSummaries();
    } catch (error) {
      console.warn(`[score] strand ${strandId} did not reopen: ${messageOf(error)}`);
    }
  }

  async function wakeAll(): Promise<void> {
    const node = host.node;
    if (!node) return;
    for (const row of node.getDiscoveredStrands().values()) attachOffered(row);
    for (const [strandId, instance] of node.getStrands()) {
      try {
        if (instance.status === 'hibernating') await node.wakeStrand(strandId);
        await reopen(strandId);
      } catch (error) {
        console.warn(`[score] strand ${strandId} did not wake: ${messageOf(error)}`);
      }
    }
  }

  function requireNode(): CadreNode {
    if (!host.node) throw new Error('Sereus is not running');
    return host.node;
  }

  /** A change to who is on the strand: it goes to the others at once, after anything still unsent. */
  async function membership(strandId: string, change: (node: CadreNode) => Promise<void>): Promise<Result> {
    try {
      if (!(await drained(strandId))) return fail('failed', 'Scores are still waiting to be sent');
      await change(requireNode());
      await open.get(strandId)?.strand.memberKeys(true);
      return ok(undefined);
    } catch (error) {
      return refusal(error);
    }
  }

  // ── Joining ─────────────────────────────────────────────────────────────────

  const joinKind = (error: unknown): JoinErrorKind => {
    if (error instanceof FormationUnreachableError) return 'unreachable';
    if (!(error instanceof FormationRejectedError)) return 'failed';
    if (error.code === 'token-spent') return 'spent';
    return error.retryable ? 'busy' : 'refused';
  };

  /** Uses the link's manager key, if it has one, now that the strand is open. */
  async function joined(strandId: string, link: InviteLink): Promise<JoinResult> {
    const strand = open.get(strandId)?.strand;
    if (!link.managerKey || !strand || (await strand.managerKeys(true)).includes(strand.memberKey)) return { ok: true, strandId };
    const claimed = await strand.claimManager(link.managerKey);
    if (!claimed.ok) console.info(`[score] manager invitation: ${claimed.error.message}`);
    return { ok: true, strandId, manager: claimed.ok ? 'waiting' : 'used' };
  }

  async function join(link: InviteLink, onStage: (stage: JoinStage) => void): Promise<JoinResult> {
    await model.start();
    const node = requireNode();
    let invitation: ReturnType<CadreNode['decodeInvitation']>;
    try {
      invitation = node.decodeInvitation(link.invitation);
    } catch (error) {
      return { ok: false, kind: 'not-an-invitation', message: messageOf(error) };
    }
    const already = records.get('joined')[invitation.token];
    if (already && records.get('strands').some(s => s.id === already)) return joined(already, link);
    if (invitation.sAppId !== SCORE_SAPP_ID) return { ok: false, kind: 'not-an-invitation', message: 'For another app' };
    if (new Date(invitation.expiration).getTime() < Date.now()) return { ok: false, kind: 'spent', message: 'Expired' };

    onStage('connecting');
    // When several people join together, a dial can time out or be told to wait. Neither uses up the
    // invitation, so ask again (docs/Sereus.md, "Joining").
    const deadline = Date.now() + JOIN_PATIENCE_MS;
    let formed: Awaited<ReturnType<CadreNode['formStrand']>>;
    for (;;) {
      try {
        formed = await node.formStrand(invitation, { purpose: 'score' });
        break;
      } catch (error) {
        const kind = joinKind(error);
        console.info(`[score] join attempt: ${kind}: ${messageOf(error)}`);
        if ((kind !== 'unreachable' && kind !== 'busy') || Date.now() + JOIN_RETRY_MS > deadline) {
          return { ok: false, kind, message: messageOf(error) };
        }
        await wait(JOIN_RETRY_MS + Math.random() * JOIN_RETRY_MS);
      }
    }
    onStage('opening');
    const { strandId } = formed;
    await records.set('joined', { ...records.get('joined'), [invitation.token]: strandId });
    await remember(strandId, { lastActive: new Date().toISOString() });
    try {
      await attach({
        Id: strandId, Type: 'c', MemberPrivateKey: formed.memberPrivateKey ?? null, FounderOwnerKey: null, FounderPeerId: null,
      }, false);
      return await joined(strandId, link);
    } catch (error) {
      return { ok: false, kind: 'failed', message: messageOf(error) };
    }
  }

  let starting: Promise<void> | null = null;
  let loadingSecrets: Promise<void> | null = null;

  const model: ScoreModel = {
    load,
    start() {
      starting ??= (async () => {
        await load();
        wire();
        if (status.node === 'failed') refreshStatus({ node: 'starting' });
        try {
          // Before any strand opens, so that an anonymous answer is known to be this person's.
          loadingSecrets ??= records.loadSecrets().catch(error => { loadingSecrets = null; throw error; });
          await loadingSecrets;
          await host.start();
        } catch (error) {
          refreshStatus({ node: 'failed', error: messageOf(error) });
          throw error;
        }
        refreshStatus({ node: 'running' });
        await Promise.resolve();
        for (const row of requireNode().getDiscoveredStrands().values()) attachOffered(row);
      })().catch(error => { starting = null; throw error; });
      return starting;
    },
    subscribe: listener => listeners.add(listener),
    status: () => status,

    profileName: () => records.get('profile').name ?? null,
    async setProfileName(name) {
      await load();
      await records.set('profile', { ...records.get('profile'), name: name.trim() });
      listeners.notify();
    },

    strands: () => summaries,

    async createStrand(name) {
      try {
        await model.start();
        const node = requireNode();
        const strandId = await foundScoreStrand(node);
        const strand = await opened(node, strandId);
        if (!strand) return fail('failed', 'The strand started without a database');
        await remember(strandId, { name: name.trim(), founded: true, lastActive: new Date().toISOString() });
        const named = await strand.setName(name);
        if (!named.ok) return named;
        const registered = await strand.setPlayerName(records.get('profile').name ?? '');
        return registered.ok ? ok(strandId) : registered;
      } catch (error) {
        return refusal(error);
      }
    },

    join,

    strand: strandId => open.get(strandId)?.strand ?? null,

    watch(strandId, onChange) {
      let watched: OpenStrand['database'] | null = null;
      let stop: (() => void) | null = null;
      const follow = (): void => {
        const database = open.get(strandId)?.database ?? null;
        if (database === watched) return;
        stop?.();
        stop = null;
        watched = database;
        if (!database) return;
        const watch = database.watchTables(TABLES, async () => { open.get(strandId)?.strand.cache.expire(); onChange(); }, { label: 'score', coalesceMs: 100, backstopMs: BACKSTOP_MS });
        stop = () => watch.dispose();
        onChange();
      };
      const unsubscribe = listeners.add(follow);
      follow();
      return () => { unsubscribe(); stop?.(); };
    },

    unsent(strandId) {
      const entries = queueOf(strandId)?.entries() ?? [];
      const undone = refused.get(strandId) ?? 0;
      if (!entries.length && !undone) return NOTHING_UNSENT;
      const items = records.get('unsent');
      return { count: entries.length, items: new Set(entries.flatMap(e => items[e.transactionId] ?? [])), refused: undone, held: held.has(strandId) };
    },
    clearRefused(strandId) {
      refused.delete(strandId);
      listeners.notify();
    },

    canInvite: strandId => records.get('strands').some(s => s.id === strandId && s.founded === true),

    async invite(strandId, kind = 'member'): Promise<Result<Invitation>> {
      try {
        const expiresInMs = INVITATION_HOURS * 3_600_000;
        const expiresAt = new Date(Date.now() + expiresInMs).toISOString();
        let managerKey: string | undefined;
        if (kind === 'manager') {
          const added = await open.get(strandId)?.strand.addManagerInvite(expiresAt);
          if (!added) return fail('failed', 'The strand is not open');
          if (!added.ok) return added;
          managerKey = added.value;
        }
        // Someone can only be let in once everything here has been sent.
        if (!(await drained(strandId)) && managerKey) return fail('failed', 'The invitation could not be sent yet');
        const invitation = await inviteToStrand(requireNode(), strandId, { uses: managerKey ? 1 : INVITATION_USES, expiresInMs });
        const name = records.get('strands').find(s => s.id === strandId)?.name;
        const made: Invitation = { kind, link: buildInviteLink(invitation, name, managerKey), expiresAt };
        if (kind === 'member') invitations.set(strandId, made);
        return ok(made);
      } catch (error) {
        return refusal(error);
      }
    },

    invitation(strandId) {
      const made = invitations.get(strandId);
      return made && new Date(made.expiresAt).getTime() > Date.now() ? made : null;
    },
    async answeredElsewhere({ link }) {
      const text = parseInviteLink(link)?.invitation;
      return !!text && (await cadre.invitations.readiness(text))?.state === 'ready';
    },

    makeManager: (strandId, memberKey) => membership(strandId, node => promote(node, strandId, memberKey)),

    removeMember: (strandId, memberKey) => membership(strandId, async node => {
      const key = await node.getControlDatabase()?.queryStrandPartyKey(strandId);
      const database = node.getStrand(strandId)?.database;
      if (!key || !database) throw new Error('The strand is not open');
      await revokeMember(database.getDatabase(), { managerKeyPair: strandMemberKeyPair(key), memberKey });
    }),

    async leave(strandId): Promise<LeaveResult> {
      try {
        const strand = open.get(strandId)?.strand;
        const known = records.get('strands').find(s => s.id === strandId);
        if (!strand && !known?.removed) return { ok: false, kind: 'failed', message: 'The strand is not open' };
        // A manager has already taken this member off, so there is nobody to tell and nothing more can be sent.
        if (!strand || strand.removed) {
          const gone = await model.forget(strandId);
          return gone.ok ? { ok: true } : { ok: false, kind: 'failed', message: gone.error.message };
        }
        if (!(await drained(strandId))) return { ok: false, kind: 'unsent', message: 'Scores are still waiting to be sent' };
        // With nobody to answer, as after being removed without hearing of it, these would wait for minutes.
        const answered = <T>(work: Promise<T>): Promise<T> => Promise.race([
          work, wait(LEAVE_MS).then((): never => { throw new Error('Nobody on the strand answered'); }),
        ]);
        const members = await answered(strand.memberKeys(true));
        const managers = await strand.managerKeys();
        // The last member can't be taken off a strand, so it is only forgotten.
        if (members.length > 1) {
          if (managers.length === 1 && managers[0] === strand.memberKey) {
            return { ok: false, kind: 'only-manager', message: 'Make someone else a manager first' };
          }
          await answered(leaveMembership(requireNode(), strandId));
        }
        const forgotten = await model.forget(strandId);
        return forgotten.ok ? { ok: true } : { ok: false, kind: 'failed', message: forgotten.error.message };
      } catch (error) {
        return { ok: false, kind: 'failed', message: messageOf(error) };
      }
    },

    async forget(strandId) {
      try {
        const node = requireNode();
        if (records.get('strands').find(s => s.id === strandId)?.founded) {
          await node.unpublishStrand(strandId, { discardQueued: true });
        } else {
          await node.forgetJoinedStrand(strandId, { discardQueued: true });
        }
        await dropRecord(strandId);
        return ok(undefined);
      } catch (error) {
        return refusal(error);
      }
    },

    hidden: activityId => records.get('hidden')[activityId] ?? [],
    async setHidden(activityId, playerIds) {
      await records.set('hidden', { ...records.get('hidden'), [activityId]: [...playerIds] });
      listeners.notify();
    },

    ...cadronsOf(cadre, () => { invitations.clear(); listeners.notify(); }),

    relay: () => host.relays()[0] ?? defaultRelay,
    defaultRelay,
    async setRelay(address) {
      try {
        await host.checkRelay(address);
        await host.setRelays([address]);
        refreshStatus();
        return ok(undefined);
      } catch (error) {
        return refusal(error);
      }
    },
  };
  return model;
}
