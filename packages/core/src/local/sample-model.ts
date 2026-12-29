import { Listeners } from '../app/listeners.js';
import type { Cadron, ScoreModel, StrandSummary, Unsent } from '../app/score-model.js';
import { DeviceRecords, memoryStore } from '../app/store.js';
import { fail, ok } from '../backend/result.js';
import type { ScoreStrand } from '../backend/score-strand.js';
import type { RegularActivity } from '../model/types.js';
import { buildInviteLink } from '../protocol/invite-link.js';
import { newId } from '../protocol/new-id.js';
import * as samples from './samples.js';
import { type LocalStrand, openContestSample, openFeedbackSample, openSample } from './index.js';

export interface SampleOptions {
  /** Whose device it is. Must be in the game. */
  viewer?: string;
  /** The game to show, or null for a device with no strands. */
  game?: RegularActivity | null;
  gameName?: string;
  /** Show the sample feedback activity instead of a game. `viewer` is then `rivera`, the teacher, or a student such as `sam`. */
  feedback?: boolean | 'unanswered' | 'contest';
  /** Null for a first start. */
  profileName?: string | null;
  connected?: boolean;
  unsent?: Unsent;
  cadrons?: readonly Cadron[];
}

const SAMPLE_INVITATION = 'c2FtcGxlLWludml0YXRpb24'.repeat(16);

/**
 * The app's model over sample games in local databases, for building screens and testing them. What
 * only Sereus can do, such as joining, is imitated just enough to show each state.
 */
export async function createSampleModel(options: SampleOptions = {}): Promise<ScoreModel> {
  const { viewer = 'bob', game = samples.fridayRummy, gameName = 'Friday rummy', connected = true } = options;
  const listeners = new Listeners();
  const records = new DeviceRecords(memoryStore());
  if (options.profileName !== null) await records.set('profile', { name: options.profileName ?? 'Bob' });
  const open = new Map<string, ScoreStrand>();
  let list: StrandSummary[] = [];
  let relay = '/dns4/relay.example.org/tcp/443/wss';
  let unsent: Unsent = options.unsent ?? { count: 0, items: new Set(), refused: 0, held: false };

  let cadrons = options.cadrons ?? [];

  const add = (id: string, local: LocalStrand, member: string, name: string, activeGame?: string): void => {
    open.set(id, local.as(member));
    list = [{ id, name, lastActive: new Date().toISOString(), state: 'open', ...(activeGame ? { activeGame } : {}) }, ...list];
    listeners.notify();
  };
  if (options.feedback === 'contest') add('sample', await openContestSample(), options.viewer ?? 'sam', 'Period 3', 'Talent show');
  else if (options.feedback) add('sample', await openFeedbackSample({ answered: options.feedback === true }), options.viewer ?? 'sam', 'Period 3', 'Tuesday');
  else if (game) add('sample', await openSample(game, gameName), viewer, 'Friends Rummy Group', gameName);

  const only = async (error: string) => fail('failed', error);
  return {
    load: async () => undefined,
    start: async () => undefined,
    subscribe: listener => listeners.add(listener),
    status: () => ({ node: 'running', connected }),
    profileName: () => records.get('profile').name ?? null,
    async setProfileName(name) {
      await records.set('profile', { name: name.trim() });
      listeners.notify();
    },
    strands: () => list,
    async createStrand(name) {
      const id = newId();
      const local = await openSample({ ...samples.newGame, players: [samples.ann], memberKeys: ['ann'] }, 'First game');
      const strand = local.as('ann');
      await strand.setName(name);
      await strand.setPlayerName(records.get('profile').name ?? 'Ann');
      add(id, local, 'ann', name);
      return ok(id);
    },
    async join(link, onStage) {
      onStage('connecting');
      if (!connected) return { ok: false, kind: 'unreachable', message: 'No connection' };
      onStage('opening');
      const id = newId();
      add(id, await openSample(samples.lateArrival, gameName), 'dan', 'Friends Rummy Group', gameName);
      return { ok: true, strandId: id, ...(link.managerKey ? { manager: 'waiting' as const } : {}) };
    },
    strand: id => open.get(id) ?? null,
    watch(_id, onChange) {
      onChange();
      const timer = setInterval(onChange, 1000);
      return () => clearInterval(timer);
    },
    unsent: () => unsent,
    clearRefused() { unsent = { ...unsent, refused: 0 }; listeners.notify(); },
    canInvite: () => true,
    invite: async (_id, kind = 'member') => ok({
      kind, link: buildInviteLink(SAMPLE_INVITATION, 'Friends Rummy Group', kind === 'manager' ? 'k'.repeat(43) : undefined), expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    }),
    invitation: () => null,
    answeredElsewhere: async () => cadrons.length > 0,
    makeManager: () => only('Not available with sample data'),
    removeMember: () => only('Not available with sample data'),
    async leave(id) {
      open.delete(id);
      list = list.filter(s => s.id !== id);
      listeners.notify();
      return { ok: true };
    },
    async forget(id) {
      open.delete(id);
      list = list.filter(s => s.id !== id);
      listeners.notify();
      return ok(undefined);
    },
    hidden: activityId => records.get('hidden')[activityId] ?? [],
    async setHidden(activityId, ids) {
      await records.set('hidden', { ...records.get('hidden'), [activityId]: [...ids] });
      listeners.notify();
    },
    cadrons: async () => ({ ok: true, value: cadrons }),
    inspectCadron: async code => (code.trim().startsWith('sereus-join:')
      ? { ok: true, value: { id: '12D3KooWSampleCadron', host: 'home.example.org', anywhere: true, secure: true } }
      : { ok: false, kind: 'not-a-code', message: 'Not a code' }),
    async addCadron() {
      if (!connected) return { ok: false, kind: 'unreachable', message: 'No connection' };
      cadrons = [...cadrons, { id: '12D3KooWSampleCadron', host: 'home.example.org', alwaysOn: true, connected: true }];
      return { ok: true, value: undefined };
    },
    async removeCadron(id) { cadrons = cadrons.filter(c => c.id !== id); return { ok: true, value: undefined }; },
    relay: () => relay,
    defaultRelay: '/dns4/relay.example.org/tcp/443/wss',
    async setRelay(address) { relay = address; listeners.notify(); return ok(undefined); },
  };
}
