import { generatePrivateKey, getPublicKey } from '@optimystic/quereus-plugin-crypto';
import type { Database } from '@quereus/quereus';
import type { FeedbackView } from '../model/feedback.js';
import { isFinished } from '../model/history.js';
import { blanksToFill, buildSheet, type Sheet } from '../model/sheet.js';
import type { ActivityEvent, Player, RegularActivity, RegularSettings } from '../model/types.js';
import { newId } from '../protocol/new-id.js';
import { signRow, type Signer, signValues } from '../protocol/sign.js';
import { withdrawInviteFields } from '../protocol/signed-fields.js';
import { type AnswerKeys, FeedbackTopics, memoryAnswerKeys } from './feedback-topics.js';
import { fail, ok, refusal, type Result } from './result.js';
import { type FollowWrites, type Read, type Row, settingsObject, SignedRows } from './signed-rows.js';

/** The types this version can show. An activity's own type may be one from a newer app. */
export type ActivityType = 'regular' | 'feedback';

export interface ActivitySummary {
  id: string;
  type: string;
  name: string;
  creatorKey: string;
  createdAt: string;
  finished: boolean;
  /** This member has removed it from their own list. */
  removed: boolean;
  /** Members who have not removed it. It can be deleted once there are none. */
  keptBy: string[];
}

/** Where photos are kept: outside the rows, which only name them. */
export interface PhotoStore {
  /** Keeps a photo and returns the text that names it. */
  put(bytes: Uint8Array): Promise<string>;
  /** Fetches a photo from whoever has it. Rejects if nobody who has it can be reached. */
  get(ref: string): Promise<Uint8Array>;
}

/** One activity as a screen shows it. */
export interface Game {
  activity: RegularActivity;
  sheet: Sheet;
  name: string;
  /** This member created it, so they can rename it or change its settings. */
  mine: boolean;
  /** This member has removed it from their own list. */
  removed: boolean;
}

/** A feedback activity as a screen shows it. */
export interface FeedbackGame extends FeedbackView {
  name: string;
  /** This member has removed it from their own list. */
  removed: boolean;
  players: Player[];
}

/** Reads settings leniently: they come from other members' apps, and the database checks nothing. */
export function parseRegularSettings(json: string): RegularSettings {
  const raw = settingsObject(json);
  const win = raw['win'] === 'low' || raw['win'] === 'none' ? raw['win'] : 'high';
  return Number.isSafeInteger(raw['target']) ? { win, target: raw['target'] as number } : { win };
}

interface Membership { members: string[]; managers: string[] }
const sameKeys = (a: string[], b: string[]): boolean => a.length === b.length && a.every(key => b.includes(key));
/** How soon membership is read again: usually, and after a read that took longer than `SLOW_MS`. */
const PROMPT_MS = 3000;
const RELAXED_MS = 60_000;
const SLOW_MS = 1000;
/** How many times a member waiting to become a manager looks promptly, before the usual pace. */
const PROMOTION_LOOKS = 20;

/**
 * One score strand, as one member uses it. Works on any Quereus database that holds the Score schema
 * and Sereus's `Strand` tables: a local one with a sample game, or a live strand.
 *
 * Reads throw if the database fails. Writes are signed as `me`, and return why they were refused.
 */
export class ScoreStrand {
  /** The topics and answers of feedback activities. */
  readonly feedback: FeedbackTopics;
  private readonly rows: SignedRows;

  constructor(
    db: Database,
    private readonly me: Signer,
    private readonly makeId: () => string = newId,
    private readonly now: () => string = () => new Date().toISOString(),
    follow: FollowWrites = (_items, write) => write(),
    private readonly photos?: PhotoStore,
    answerKeys: AnswerKeys = memoryAnswerKeys(),
  ) {
    this.rows = new SignedRows(db, me, follow);
    this.feedback = new FeedbackTopics(this.rows, this, answerKeys, makeId, now);
  }

  private known: Membership | null = null;
  private reading: Promise<Membership> | null = null;
  private readAgainAt = 0;
  private readonly askedAbout = new Set<string>();
  private readonly newcomers = new Set<string>();
  /** Reads of the members in a row that did not have this member. */
  private missedMe = 0;

  /** Called when the members or managers have changed, or it is clear that this member was removed. */
  onMembership?: () => void;

  /** Whether a manager has taken this member off the strand. One read may be behind, so it takes two. */
  get removed(): boolean { return this.missedMe >= 2; }

  /** Sereus said that this member was removed, which this device's own copy of the member list may never show. */
  private cutOff = false;

  /** Sereus says that this member was removed, or (`false`) that they are on the strand after all. */
  markRemoved(removed = true): void {
    if (this.cutOff === removed) return;
    this.cutOff = removed;
    this.missedMe = removed ? 2 : 0;
    if (removed && this.known) this.known = this.asCutOff(this.known);
    else this.known = null;
    this.onMembership?.();
  }

  private asCutOff({ members, managers }: Membership): Membership {
    const others = (keys: string[]) => keys.filter(key => key !== this.memberKey);
    return { members: others(members), managers: others(managers) };
  }

  get memberKey(): string { return this.me.publicKeyB64; }

  /** What screens read last. Whoever hears about changes to the database tells it. */
  get cache(): Pick<SignedRows['cache'], 'track' | 'changed' | 'expire'> { return this.rows.cache; }

  // ── The strand and its players ──────────────────────────────────────────────

  async name(): Promise<string | null> {
    return (await this.rows.look('select Name from App.StrandInfo'))[0]?.['Name'] as string | undefined ?? null;
  }

  setName(name: string): Promise<Result> {
    return this.rows.replace('StrandInfo', {}, { Name: name.trim() }, { SignerKey: this.memberKey });
  }

  /** The members as last known, unless `fresh` asks the strand. */
  async memberKeys(fresh = false): Promise<string[]> { return (await this.membership(fresh)).members; }

  async managerKeys(fresh = false): Promise<string[]> { return (await this.membership(fresh)).managers; }

  /**
   * Sereus answers a read of its own tables only after trying to reach every member, which takes seconds
   * for each who is gone, and other reads wait behind it (docs/Sereus.md). So screens get what was last
   * read, and it is read again now and then: less often when that is slow.
   */
  private async membership(fresh: boolean): Promise<Membership> {
    const known = this.known;
    if (known && !fresh) {
      if (Date.now() >= this.readAgainAt) this.readMembership().catch(() => undefined);
      return known;
    }
    // A read already under way may have begun before the change that the caller wants to see.
    if (fresh) await this.reading?.catch(() => undefined);
    return this.readMembership();
  }

  private readMembership(): Promise<Membership> {
    return this.reading ??= (async () => {
      const began = Date.now();
      try {
        const read: Membership = {
          members: (await this.rows.read('select Key from Strand.Member')).map(r => String(r['Key'])),
          managers: (await this.rows.read('select MemberKey from Strand.Manager')).map(r => String(r['MemberKey'])),
        };
        const { members, managers } = this.cutOff ? this.asCutOff(read) : read;
        const before = this.known;
        this.known = { members, managers };
        this.missedMe = members.includes(this.memberKey) ? 0 : this.missedMe + 1;
        if (this.missedMe === 2 || (before && !(sameKeys(before.members, members) && sameKeys(before.managers, managers)))) this.onMembership?.();
        return this.known;
      } finally {
        this.readAgainAt = Date.now() + (Date.now() - began > SLOW_MS && this.missedMe !== 1 ? RELAXED_MS : PROMPT_MS);
        this.reading = null;
      }
    })();
  }

  // ── Manager invitations (docs/Schema.md) ────────────────────────────────────

  /** Records a one-time invitation to become a manager. Returns the private key that goes in the link. */
  async addManagerInvite(expiresAt: string): Promise<Result<string>> {
    const privateKey = generatePrivateKey('ed25519', 'base64url') as string;
    const added = await this.rows.insert('ManagerInvite', { Key: publicKeyOf(privateKey), ExpiresAt: expiresAt, SignerKey: this.memberKey });
    return added.ok ? ok(privateKey) : added;
  }

  /** Uses a manager invitation. A manager's app then makes this member one. Refused as `conflict` if it was used before. */
  async claimManager(privateKey: string): Promise<Result> {
    const row: Row = { InviteKey: publicKeyOf(privateKey), MemberKey: this.memberKey };
    const [claimed] = await this.rows.read('select MemberKey from App.ManagerClaim where InviteKey = ?', [row['InviteKey']!]);
    if (claimed) return claimed['MemberKey'] === this.memberKey ? ok(undefined) : fail('conflict', 'Someone else has used this invitation');
    const signature = signRow({ privateKeyB64: privateKey, publicKeyB64: String(row['InviteKey']) }, 'ManagerClaim', row);
    return this.rows.attempt(() => this.rows.db.exec(
      'insert into App.ManagerClaim (InviteKey, MemberKey, InviteSignature) values (?, ?, ?)', [...Object.values(row), signature]));
  }

  /** Cancels a manager invitation that nobody has used. */
  withdrawManagerInvite(privateKey: string): Promise<Result> {
    const key = publicKeyOf(privateKey);
    return this.rows.attempt(() => this.rows.db.exec(
      'delete from App.ManagerInvite with context ManagerKey = ?, ManagerSignature = ? where Key = ?',
      [this.memberKey, signValues(this.me, withdrawInviteFields(key)), key]));
  }

  /** Members who have used a manager invitation, before it expired, and are not managers yet. */
  async waitingManagers(): Promise<string[]> {
    const claims = await this.rows.look(
      'select C.MemberKey as MemberKey, I.ExpiresAt as ExpiresAt from App.ManagerClaim C join App.ManagerInvite I on I.Key = C.InviteKey');
    const now = this.now();
    const waiting = [...new Set(claims.filter(c => String(c['ExpiresAt']) > now).map(c => String(c['MemberKey'])))];
    // Whoever has just joined may not be among the members as last known. Once each, since those who left never will be.
    const known = await this.memberKeys();
    const strangers = waiting.filter(key => !known.includes(key) && !this.askedAbout.has(key));
    for (const key of strangers) this.askedAbout.add(key);
    const { members, managers } = await this.membership(strangers.length > 0);
    if (waiting.includes(this.memberKey) && !managers.includes(this.memberKey)) this.watchForPromotion();
    return waiting.filter(key => members.includes(key) && !managers.includes(key));
  }

  private promotionLooks = 0;
  private promotionTimer: ReturnType<typeof setTimeout> | null = null;

  /** Looks at the managers every few seconds for a while: their own phone should not be the last to know. */
  private watchForPromotion(): void {
    if (this.promotionTimer || this.promotionLooks >= PROMOTION_LOOKS) return;
    this.promotionLooks++;
    this.promotionTimer = setTimeout(() => {
      this.promotionTimer = null;
      this.membership(true)
        .then(({ managers }) => { if (!managers.includes(this.memberKey)) this.watchForPromotion(); })
        .catch(() => undefined);
    }, PROMPT_MS);
    (this.promotionTimer as { unref?: () => void }).unref?.();
  }

  async players(): Promise<Player[]> {
    const players = (await this.rows.look('select Id, KeeperKey, Name from App.Player order by Name, Id'))
      .map(r => ({ id: String(r['Id']), keeperKey: String(r['KeeperKey']), name: String(r['Name']) }));
    // A name nobody had before means that someone has joined. Once each, since those who left keep theirs.
    const members = this.known?.members;
    const joined = members ? players.filter(p => p.id === p.keeperKey && !members.includes(p.id) && !this.newcomers.has(p.id)) : [];
    for (const { id } of joined) this.newcomers.add(id);
    if (joined.length) this.membership(true).catch(() => undefined);
    return players;
  }

  /** Creates or renames a player this member keeps. Without `playerId`, the member's own. */
  setPlayerName(name: string, playerId = this.memberKey): Promise<Result> {
    return this.rows.replace('Player', { Id: playerId }, { KeeperKey: this.memberKey, Name: name.trim(), Avatar: null });
  }

  /** Adds a player without a device, scored by this member. Returns its id. */
  async addStandIn(name: string): Promise<Result<string>> {
    const id = this.makeId();
    const added = await this.setPlayerName(name, id);
    return added.ok ? ok(id) : added;
  }

  /** The time of the latest activity, score or finish, by the clocks of those who wrote them. */
  async lastActivity(): Promise<string | null> {
    const latest = await Promise.all([
      this.rows.look('select max(CreatedAt) as At from App.Activity'),
      this.rows.look('select max(At) as At from App.ScoreEntry'),
      this.rows.look('select max(At) as At from App.ActivityEvent'),
      this.rows.look('select max(At) as At from App.Answer'),
    ]);
    return latest.map(rows => rows[0]?.['At']).filter(at => typeof at === 'string').sort().at(-1) ?? null;
  }

  // ── Activities ──────────────────────────────────────────────────────────────

  async activities(): Promise<ActivitySummary[]> {
    const [activities, events, removals, members] = await Promise.all([
      this.rows.look('select Id, Type, Name, CreatorKey, CreatedAt from App.Activity order by CreatedAt desc, Id'),
      this.rows.look('select Id, ActivityId, Seq, Kind, MemberKey, At from App.ActivityEvent'),
      this.rows.look('select ActivityId, MemberKey from App.ActivityRemoval where Removed = 1'),
      this.memberKeys(),
    ]);
    return activities.map(a => {
      const removedBy = new Set(removals.filter(r => r['ActivityId'] === a['Id']).map(r => String(r['MemberKey'])));
      return {
        id: String(a['Id']),
        type: String(a['Type']),
        name: String(a['Name']),
        creatorKey: String(a['CreatorKey']),
        createdAt: String(a['CreatedAt']),
        finished: isFinished(events.filter(e => e['ActivityId'] === a['Id']).map(toEvent)),
        removed: removedBy.has(this.memberKey),
        keptBy: members.filter(m => !removedBy.has(m)),
      };
    });
  }

  createRegular(name: string, settings: RegularSettings): Promise<Result<string>> {
    return this.create('regular', name, settings);
  }

  createFeedback(name: string): Promise<Result<string>> { return this.create('feedback', name, {}); }

  private async create(type: ActivityType, name: string, settings: object): Promise<Result<string>> {
    const id = this.makeId();
    const created = await this.rows.insert('Activity', {
      Id: id, Type: type, Name: name.trim(), Settings: JSON.stringify(settings),
      CreatorKey: this.memberKey, CreatedAt: this.now(), Revision: 1,
    });
    return created.ok ? ok(id) : created;
  }

  /** Renames an activity and changes how it is ranked. Only its creator can. */
  updateRegular(activityId: string, name: string, settings: RegularSettings): Promise<Result> {
    return this.updateActivity(activityId, name, current => {
      // Settings that a newer app wrote, and this one doesn't know, are kept.
      const { win: _win, target: _target, ...others } = current;
      return { ...others, ...settings };
    });
  }

  rename(activityId: string, name: string): Promise<Result> {
    return this.updateActivity(activityId, name, current => current);
  }

  private async updateActivity(
    activityId: string, name: string, change: (settings: Record<string, unknown>) => object,
  ): Promise<Result> {
    const [activity] = await this.rows.read('select Type, CreatorKey, CreatedAt, Settings from App.Activity where Id = ?', [activityId]);
    if (!activity) return fail('invalid-input', 'There is no such activity');
    if (activity['CreatorKey'] !== this.memberKey) return fail('not-creator', 'Only its creator can change an activity');
    return this.rows.replace('Activity', { Id: activityId }, {
      Type: String(activity['Type']), Name: name.trim(), Settings: JSON.stringify(change(settingsObject(String(activity['Settings'])))),
      CreatorKey: this.memberKey, CreatedAt: String(activity['CreatedAt']),
    });
  }

  finish(activityId: string): Promise<Result> { return this.addEvent(activityId, 'finish'); }
  reopen(activityId: string): Promise<Result> { return this.addEvent(activityId, 'reopen'); }

  private async addEvent(activityId: string, kind: 'finish' | 'reopen'): Promise<Result> {
    const [latest] = await this.rows.read(
      'select max(Seq) as Seq from App.ActivityEvent where ActivityId = ?', [activityId]);
    return this.rows.insert('ActivityEvent', {
      Id: this.makeId(), ActivityId: activityId, Seq: Number(latest?.['Seq'] ?? 0) + 1, Kind: kind,
      MemberKey: this.memberKey, At: this.now(),
    });
  }

  /** Hides an activity from this member's list, or brings it back. */
  setRemoved(activityId: string, removed: boolean): Promise<Result> {
    return this.rows.replace('ActivityRemoval', { ActivityId: activityId, MemberKey: this.memberKey }, { Removed: removed ? 1 : 0 });
  }

  /** Deletes an activity for everyone. Refused as `still-in-use` until every member has removed it. */
  async purge(activityId: string): Promise<Result> {
    const children = [
      'Answer', 'Topic', 'Proof', 'Verification', 'ScoreEntry', 'Participation', 'ActivityEvent', 'ActivityRemoval',
    ];
    const statements = [
      ...children.map(table => `delete from App.${table} where ActivityId = :id;`),
      'delete from App.Activity where Id = :id;',
    ];
    return this.rows.attempt(() => this.rows.db.exec(`begin; ${statements.join(' ')} commit;`, { id: activityId }));
  }

  // ── Regular scoring ─────────────────────────────────────────────────────────

  /** Everything needed to work out an activity's sheet, or null if there is no such activity. */
  async regular(activityId: string): Promise<RegularActivity | null> {
    const where = 'where ActivityId = ?';
    const [activity, memberKeys, players, participation, entries, verifications, proofs, events] = await Promise.all([
      this.rows.look('select Settings from App.Activity where Id = ?', [activityId]),
      this.memberKeys(),
      this.players(),
      this.rows.look(`select PlayerId, Suspended from App.Participation ${where}`, [activityId]),
      this.rows.look(`select PlayerId, Round, Revision, Points, At from App.ScoreEntry ${where}`, [activityId]),
      this.rows.look(`select PlayerId, Round, Revision, VerifierKey, Step, Confirmed, At from App.Verification ${where}`, [activityId]),
      this.rows.look(`select Id, PlayerId, Round, Revision, Photo, At from App.Proof ${where}`, [activityId]),
      this.events(activityId),
    ]);
    if (!activity[0]) return null;
    return {
      settings: parseRegularSettings(String(activity[0]['Settings'])),
      memberKeys,
      players,
      participation: participation.map(r => ({ playerId: String(r['PlayerId']), suspended: Number(r['Suspended']) === 1 })),
      entries: entries.map(r => ({
        playerId: String(r['PlayerId']), round: Number(r['Round']), revision: Number(r['Revision']),
        points: r['Points'] === null ? null : Number(r['Points']), at: String(r['At']),
      })),
      verifications: verifications.map(r => ({
        playerId: String(r['PlayerId']), round: Number(r['Round']), revision: Number(r['Revision']),
        verifierKey: String(r['VerifierKey']), step: Number(r['Step']), confirmed: Number(r['Confirmed']) === 1,
        at: String(r['At']),
      })),
      proofs: proofs.map(r => ({
        id: String(r['Id']), playerId: String(r['PlayerId']), round: Number(r['Round']), revision: Number(r['Revision']),
        photo: String(r['Photo']), at: String(r['At']),
      })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)),
      events,
    };
  }

  async sheet(activityId: string, hidden: readonly string[] = []): Promise<Sheet | null> {
    const activity = await this.regular(activityId);
    return activity && buildSheet(activity, { memberKey: this.memberKey, hidden });
  }

  /** An activity's name, data and sheet, or null if there is no such activity. */
  async game(activityId: string, hidden: readonly string[] = []): Promise<Game | null> {
    const [named, removal, activity] = await Promise.all([
      this.rows.look('select Name, CreatorKey from App.Activity where Id = ?', [activityId]),
      this.rows.look('select Removed from App.ActivityRemoval where ActivityId = ? and MemberKey = ?', [activityId, this.memberKey]),
      this.regular(activityId),
    ]);
    if (!activity || !named[0]) return null;
    return {
      activity,
      sheet: buildSheet(activity, { memberKey: this.memberKey, hidden }),
      name: String(named[0]['Name']),
      mine: named[0]['CreatorKey'] === this.memberKey,
      removed: Number(removal[0]?.['Removed'] ?? 0) === 1,
    };
  }

  /** A feedback activity as a screen shows it, or null if there is no such activity. */
  async feedbackActivity(activityId: string): Promise<FeedbackGame | null> {
    const [named, removal, view, players] = await Promise.all([
      this.rows.look('select Name from App.Activity where Id = ?', [activityId]),
      this.rows.look('select Removed from App.ActivityRemoval where ActivityId = ? and MemberKey = ?', [activityId, this.memberKey]),
      this.feedback.view(activityId),
      this.players(),
    ]);
    if (!view || !named[0]) return null;
    return { ...view, name: String(named[0]['Name']), removed: Number(removal[0]?.['Removed'] ?? 0) === 1, players };
  }

  /** Enters or changes a score, or clears it with null. */
  async setScore(activityId: string, playerId: string, round: number, points: number | null): Promise<Result> {
    if (points !== null && !Number.isSafeInteger(points)) return fail('invalid-input', 'A score must be a whole number');
    if (isFinished(await this.events(activityId))) return fail('activity-finished', 'The activity is finished');
    return this.rows.retrying(async () => {
      const [latest] = await this.rows.read(
        'select max(Revision) as Revision from App.ScoreEntry where ActivityId = ? and PlayerId = ? and Round = ?',
        [activityId, playerId, round]);
      const revision = Number(latest?.['Revision'] ?? 0) + 1;
      if (points === null && revision === 1) return fail('no-score', 'There is no score to clear');
      return this.rows.insert('ScoreEntry', {
        ActivityId: activityId, PlayerId: playerId, Round: round, Revision: revision, Points: points, At: this.now(),
      });
    });
  }

  /** Puts a zero in each of a player's blanks, all or none. Returns how many were filled. */
  async fillBlanks(activityId: string, playerId: string): Promise<Result<number>> {
    const sheet = await this.sheet(activityId);
    if (sheet?.finished) return fail('activity-finished', 'The activity is finished');
    const at = this.now();
    const rows = (sheet ? blanksToFill(sheet, playerId) : []).map((cell): Row => ({
      ActivityId: activityId, PlayerId: playerId, Round: cell.round, Revision: cell.revision + 1, Points: 0, At: at,
    }));
    if (!rows.length) return ok(0);
    const filled = await this.rows.insertAll('ScoreEntry', rows);
    return filled.ok ? ok(rows.length) : filled;
  }

  /** Adds a stand-in to an activity, or suspends or resumes any player this member keeps. */
  setParticipation(activityId: string, playerId: string, suspended: boolean): Promise<Result> {
    return this.rows.replace('Participation', { ActivityId: activityId, PlayerId: playerId }, { Suspended: suspended ? 1 : 0 });
  }

  /**
   * Vouches for a score, or takes that back. `revision` is the version the member was looking at, so
   * that a score changed in the meantime isn't verified unseen.
   */
  async setVerified(
    activityId: string, playerId: string, round: number, revision: number, confirmed: boolean,
  ): Promise<Result> {
    return this.rows.retrying(async () => {
      const [latest] = await this.rows.read(
        `select Step, Confirmed from App.Verification
         where ActivityId = ? and PlayerId = ? and Round = ? and Revision = ? and VerifierKey = ?
         order by Step desc limit 1`,
        [activityId, playerId, round, revision, this.memberKey]);
      if ((Number(latest?.['Confirmed'] ?? 0) === 1) === confirmed) return ok(undefined);
      return this.rows.insert('Verification', {
        ActivityId: activityId, PlayerId: playerId, Round: round, Revision: revision, VerifierKey: this.memberKey,
        Step: Number(latest?.['Step'] ?? 0) + 1, Confirmed: confirmed ? 1 : 0, At: this.now(),
      });
    });
  }

  /** Keeps a photo and attaches it to one version of a score that this member keeps. */
  async addPhoto(activityId: string, playerId: string, round: number, revision: number, bytes: Uint8Array): Promise<Result> {
    if (!this.photos) return fail('failed', 'Photos are not available');
    let photo: string;
    try {
      photo = await this.photos.put(bytes);
    } catch (error) {
      return refusal(error);
    }
    return this.rows.insert('Proof', {
      Id: this.makeId(), ActivityId: activityId, PlayerId: playerId, Round: round, Revision: revision, Photo: photo, At: this.now(),
    });
  }

  /** A photo's bytes, or null if nobody who has it can be reached yet. */
  async photo(ref: string): Promise<Uint8Array | null> {
    try {
      return await this.photos?.get(ref) ?? null;
    } catch (error) {
      console.info(`[score] a photo is not here yet: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /** When an activity was finished or reopened, and by whom. */
  async events(activityId: string): Promise<ActivityEvent[]> {
    return (await this.rows.look(
      'select Id, Seq, Kind, MemberKey, At from App.ActivityEvent where ActivityId = ?', [activityId])).map(toEvent);
  }
}

const publicKeyOf = (privateKey: string): string => getPublicKey(privateKey, 'ed25519', 'base64url', 'base64url') as string;

const toEvent = (r: Read) => ({
  id: String(r['Id']), seq: Number(r['Seq']), kind: r['Kind'] as 'finish' | 'reopen',
  memberKey: String(r['MemberKey']), at: String(r['At']),
});
