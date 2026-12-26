import { generatePrivateKey, getPublicKey } from '@optimystic/quereus-plugin-crypto';
import type { Database, SqlValue } from '@quereus/quereus';
import { isFinished } from '../model/history.js';
import { blanksToFill, buildSheet, type Sheet } from '../model/sheet.js';
import type { Player, RegularActivity, RegularSettings } from '../model/types.js';
import { newId } from '../protocol/new-id.js';
import { signRow, type Signer, signValues } from '../protocol/sign.js';
import { type ColumnValue, SIGNED_COLUMNS, type SignedTable, withdrawInviteFields } from '../protocol/signed-fields.js';
import { fail, ok, refusal, type Result } from './result.js';

type Row = Record<string, ColumnValue>;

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

export interface ScoreRef { activityId: string; playerId: string; round: number }
/** Runs a write that enters scores, so that the caller can follow it until it is delivered. */
export type FollowScores = (scores: ScoreRef[], write: () => Promise<unknown>) => Promise<unknown>;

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

const ATTEMPTS = 4;

function settingsObject(json: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch { /* treated as no settings */ }
  return {};
}

/** Reads settings leniently: they come from other members' apps, and the database checks nothing. */
export function parseRegularSettings(json: string): RegularSettings {
  const raw = settingsObject(json);
  const win = raw['win'] === 'low' || raw['win'] === 'none' ? raw['win'] : 'high';
  return Number.isSafeInteger(raw['target']) ? { win, target: raw['target'] as number } : { win };
}

interface Membership { members: string[]; managers: string[] }
/** How soon membership is read again: usually, and after a read that took longer than `SLOW_MS`. */
const PROMPT_MS = 3000;
const RELAXED_MS = 60_000;
const SLOW_MS = 1000;

/**
 * One score strand, as one member uses it. Works on any Quereus database that holds the Score schema
 * and Sereus's `Strand` tables: a local one with a sample game, or a live strand.
 *
 * Reads throw if the database fails. Writes are signed as `me`, and return why they were refused.
 */
export class ScoreStrand {
  constructor(
    private readonly db: Database,
    private readonly me: Signer,
    private readonly makeId: () => string = newId,
    private readonly now: () => string = () => new Date().toISOString(),
    private readonly follow: FollowScores = (_scores, write) => write(),
    private readonly photos?: PhotoStore,
  ) {}

  private known: Membership | null = null;
  private reading: Promise<Membership> | null = null;
  private readAgainAt = 0;

  get memberKey(): string { return this.me.publicKeyB64; }

  // ── The strand and its players ──────────────────────────────────────────────

  async name(): Promise<string | null> {
    return (await this.rows('select Name from App.StrandInfo'))[0]?.['Name'] as string | undefined ?? null;
  }

  setName(name: string): Promise<Result> {
    return this.replace('StrandInfo', {}, { Name: name.trim() }, { SignerKey: this.memberKey });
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
        const members = (await this.rows('select Key from Strand.Member')).map(r => String(r['Key']));
        const managers = (await this.rows('select MemberKey from Strand.Manager')).map(r => String(r['MemberKey']));
        return (this.known = { members, managers });
      } finally {
        this.readAgainAt = Date.now() + (Date.now() - began > SLOW_MS ? RELAXED_MS : PROMPT_MS);
        this.reading = null;
      }
    })();
  }

  // ── Manager invitations (docs/Schema.md) ────────────────────────────────────

  /** Records a one-time invitation to become a manager. Returns the private key that goes in the link. */
  async addManagerInvite(expiresAt: string): Promise<Result<string>> {
    const privateKey = generatePrivateKey('ed25519', 'base64url') as string;
    const added = await this.insert('ManagerInvite', { Key: publicKeyOf(privateKey), ExpiresAt: expiresAt, SignerKey: this.memberKey });
    return added.ok ? ok(privateKey) : added;
  }

  /** Uses a manager invitation. A manager's app then makes this member one. Refused as `conflict` if it was used before. */
  async claimManager(privateKey: string): Promise<Result> {
    const row: Row = { InviteKey: publicKeyOf(privateKey), MemberKey: this.memberKey };
    const [claimed] = await this.rows('select MemberKey from App.ManagerClaim where InviteKey = ?', [row['InviteKey']!]);
    if (claimed) return claimed['MemberKey'] === this.memberKey ? ok(undefined) : fail('conflict', 'Someone else has used this invitation');
    const signature = signRow({ privateKeyB64: privateKey, publicKeyB64: String(row['InviteKey']) }, 'ManagerClaim', row);
    return this.attempt(() => this.db.exec(
      'insert into App.ManagerClaim (InviteKey, MemberKey, InviteSignature) values (?, ?, ?)', [...Object.values(row), signature] as SqlValue[]));
  }

  /** Cancels a manager invitation that nobody has used. */
  withdrawManagerInvite(privateKey: string): Promise<Result> {
    const key = publicKeyOf(privateKey);
    return this.attempt(() => this.db.exec(
      'delete from App.ManagerInvite with context ManagerKey = ?, ManagerSignature = ? where Key = ?',
      [this.memberKey, signValues(this.me, withdrawInviteFields(key)), key]));
  }

  /** Members who have used a manager invitation, before it expired, and are not managers yet. */
  async waitingManagers(): Promise<string[]> {
    const [claims, members, managers] = await Promise.all([
      this.rows('select C.MemberKey as MemberKey, I.ExpiresAt as ExpiresAt from App.ManagerClaim C join App.ManagerInvite I on I.Key = C.InviteKey'),
      this.memberKeys(), this.managerKeys(),
    ]);
    const now = this.now();
    return [...new Set(claims.filter(c => String(c['ExpiresAt']) > now).map(c => String(c['MemberKey'])))]
      .filter(key => members.includes(key) && !managers.includes(key));
  }

  async players(): Promise<Player[]> {
    return (await this.rows('select Id, KeeperKey, Name from App.Player order by Name, Id'))
      .map(r => ({ id: String(r['Id']), keeperKey: String(r['KeeperKey']), name: String(r['Name']) }));
  }

  /** Creates or renames a player this member keeps. Without `playerId`, the member's own. */
  setPlayerName(name: string, playerId = this.memberKey): Promise<Result> {
    return this.replace('Player', { Id: playerId }, { KeeperKey: this.memberKey, Name: name.trim(), Avatar: null });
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
      this.rows('select max(CreatedAt) as At from App.Activity'),
      this.rows('select max(At) as At from App.ScoreEntry'),
      this.rows('select max(At) as At from App.ActivityEvent'),
    ]);
    return latest.map(rows => rows[0]?.['At']).filter(at => typeof at === 'string').sort().at(-1) ?? null;
  }

  // ── Activities ──────────────────────────────────────────────────────────────

  async activities(): Promise<ActivitySummary[]> {
    const [activities, events, removals, members] = await Promise.all([
      this.rows('select Id, Type, Name, CreatorKey, CreatedAt from App.Activity order by CreatedAt desc, Id'),
      this.rows('select Id, ActivityId, Seq, Kind, MemberKey, At from App.ActivityEvent'),
      this.rows('select ActivityId, MemberKey from App.ActivityRemoval where Removed = 1'),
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

  async createRegular(name: string, settings: RegularSettings): Promise<Result<string>> {
    const id = this.makeId();
    const created = await this.insert('Activity', {
      Id: id, Type: 'regular', Name: name.trim(), Settings: JSON.stringify(settings),
      CreatorKey: this.memberKey, CreatedAt: this.now(), Revision: 1,
    });
    return created.ok ? ok(id) : created;
  }

  /** Renames an activity and changes how it is ranked. Only its creator can. */
  async updateRegular(activityId: string, name: string, settings: RegularSettings): Promise<Result> {
    const [activity] = await this.rows('select Type, CreatorKey, CreatedAt, Settings from App.Activity where Id = ?', [activityId]);
    if (!activity) return fail('invalid-input', 'There is no such activity');
    if (activity['CreatorKey'] !== this.memberKey) return fail('not-creator', 'Only its creator can change an activity');
    // Settings that a newer app wrote, and this one doesn't know, are kept.
    const { win: _win, target: _target, ...others } = settingsObject(String(activity['Settings']));
    return this.replace('Activity', { Id: activityId }, {
      Type: String(activity['Type']), Name: name.trim(), Settings: JSON.stringify({ ...others, ...settings }),
      CreatorKey: this.memberKey, CreatedAt: String(activity['CreatedAt']),
    });
  }

  finish(activityId: string): Promise<Result> { return this.addEvent(activityId, 'finish'); }
  reopen(activityId: string): Promise<Result> { return this.addEvent(activityId, 'reopen'); }

  private async addEvent(activityId: string, kind: 'finish' | 'reopen'): Promise<Result> {
    const [latest] = await this.rows(
      'select max(Seq) as Seq from App.ActivityEvent where ActivityId = ?', [activityId]);
    return this.insert('ActivityEvent', {
      Id: this.makeId(), ActivityId: activityId, Seq: Number(latest?.['Seq'] ?? 0) + 1, Kind: kind,
      MemberKey: this.memberKey, At: this.now(),
    });
  }

  /** Hides an activity from this member's list, or brings it back. */
  setRemoved(activityId: string, removed: boolean): Promise<Result> {
    return this.replace('ActivityRemoval', { ActivityId: activityId, MemberKey: this.memberKey }, { Removed: removed ? 1 : 0 });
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
    return this.attempt(() => this.db.exec(`begin; ${statements.join(' ')} commit;`, { id: activityId }));
  }

  // ── Regular scoring ─────────────────────────────────────────────────────────

  /** Everything needed to work out an activity's sheet, or null if there is no such activity. */
  async regular(activityId: string): Promise<RegularActivity | null> {
    const where = 'where ActivityId = ?';
    const [activity, memberKeys, players, participation, entries, verifications, proofs, events] = await Promise.all([
      this.rows('select Settings from App.Activity where Id = ?', [activityId]),
      this.memberKeys(),
      this.players(),
      this.rows(`select PlayerId, Suspended from App.Participation ${where}`, [activityId]),
      this.rows(`select PlayerId, Round, Revision, Points, At from App.ScoreEntry ${where}`, [activityId]),
      this.rows(`select PlayerId, Round, Revision, VerifierKey, Step, Confirmed, At from App.Verification ${where}`, [activityId]),
      this.rows(`select Id, PlayerId, Round, Revision, Photo, At from App.Proof ${where}`, [activityId]),
      this.rows(`select Id, Seq, Kind, MemberKey, At from App.ActivityEvent ${where}`, [activityId]),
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
      events: events.map(toEvent),
    };
  }

  async sheet(activityId: string, hidden: readonly string[] = []): Promise<Sheet | null> {
    const activity = await this.regular(activityId);
    return activity && buildSheet(activity, { memberKey: this.memberKey, hidden });
  }

  /** An activity's name, data and sheet, or null if there is no such activity. */
  async game(activityId: string, hidden: readonly string[] = []): Promise<Game | null> {
    const [named, removal, activity] = await Promise.all([
      this.rows('select Name, CreatorKey from App.Activity where Id = ?', [activityId]),
      this.rows('select Removed from App.ActivityRemoval where ActivityId = ? and MemberKey = ?', [activityId, this.memberKey]),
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

  /** Enters or changes a score, or clears it with null. */
  async setScore(activityId: string, playerId: string, round: number, points: number | null): Promise<Result> {
    if (points !== null && !Number.isSafeInteger(points)) return fail('invalid-input', 'A score must be a whole number');
    if (await this.isFinished(activityId)) return fail('activity-finished', 'The activity is finished');
    return this.retrying(async () => {
      const [latest] = await this.rows(
        'select max(Revision) as Revision from App.ScoreEntry where ActivityId = ? and PlayerId = ? and Round = ?',
        [activityId, playerId, round]);
      const revision = Number(latest?.['Revision'] ?? 0) + 1;
      if (points === null && revision === 1) return fail('no-score', 'There is no score to clear');
      return this.insert('ScoreEntry', {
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
    const filled = await this.insertAll('ScoreEntry', rows);
    return filled.ok ? ok(rows.length) : filled;
  }

  /** Adds a stand-in to an activity, or suspends or resumes any player this member keeps. */
  setParticipation(activityId: string, playerId: string, suspended: boolean): Promise<Result> {
    return this.replace('Participation', { ActivityId: activityId, PlayerId: playerId }, { Suspended: suspended ? 1 : 0 });
  }

  /**
   * Vouches for a score, or takes that back. `revision` is the version the member was looking at, so
   * that a score changed in the meantime isn't verified unseen.
   */
  async setVerified(
    activityId: string, playerId: string, round: number, revision: number, confirmed: boolean,
  ): Promise<Result> {
    return this.retrying(async () => {
      const [latest] = await this.rows(
        `select Step, Confirmed from App.Verification
         where ActivityId = ? and PlayerId = ? and Round = ? and Revision = ? and VerifierKey = ?
         order by Step desc limit 1`,
        [activityId, playerId, round, revision, this.memberKey]);
      if ((Number(latest?.['Confirmed'] ?? 0) === 1) === confirmed) return ok(undefined);
      return this.insert('Verification', {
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
    return this.insert('Proof', {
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

  private async isFinished(activityId: string): Promise<boolean> {
    return isFinished((await this.rows(
      'select Id, Seq, Kind, MemberKey, At from App.ActivityEvent where ActivityId = ?', [activityId])).map(toEvent));
  }

  // ── Writing ─────────────────────────────────────────────────────────────────

  private insert(table: SignedTable, row: Row, unsigned: Row = {}): Promise<Result> {
    return this.insertAll(table, [row], unsigned);
  }

  /** One statement, so all the rows are written or none. */
  private insertAll(table: SignedTable, rows: Row[], unsigned: Row = {}): Promise<Result> {
    const columns = [...SIGNED_COLUMNS[table], ...Object.keys(unsigned), 'Signature'];
    const values = rows.flatMap(row => [
      ...SIGNED_COLUMNS[table].map(c => row[c]!), ...Object.values(unsigned), signRow(this.me, table, row),
    ]);
    const tuple = `(${columns.map(() => '?').join(', ')})`;
    const write = (): Promise<unknown> => this.db.exec(
      `insert into App.${table} (${columns.join(', ')}) values ${rows.map(() => tuple).join(', ')}`,
      values as SqlValue[],
    );
    if (table !== 'ScoreEntry') return this.attempt(write);
    const scores = rows.map(row => ({
      activityId: String(row['ActivityId']), playerId: String(row['PlayerId']), round: Number(row['Round']),
    }));
    return this.attempt(() => this.follow(scores, write));
  }

  /** Writes the row with this key and one revision more than it has, creating it if it isn't there. */
  private replace(table: SignedTable, key: Row, values: Row, unsigned: Row = {}): Promise<Result> {
    const where = Object.keys(key).map(c => `${c} = ?`).join(' and ');
    return this.retrying(async () => {
      const [current] = await this.rows(
        `select Revision from App.${table}${where && ` where ${where}`}`, Object.values(key));
      const row: Row = { ...key, ...values, Revision: Number(current?.['Revision'] ?? 0) + 1 };
      if (!current) return this.insert(table, row, unsigned);
      const set: Row = { ...values, Revision: row['Revision']!, ...unsigned, Signature: signRow(this.me, table, row) };
      return this.attempt(() => this.db.exec(
        `update App.${table} set ${Object.keys(set).map(c => `${c} = ?`).join(', ')}${where && ` where ${where}`}`,
        [...Object.values(set), ...Object.values(key)] as SqlValue[],
      ));
    });
  }

  private async attempt(write: () => Promise<unknown>): Promise<Result> {
    try {
      await write();
      return ok(undefined);
    } catch (error) {
      return refusal(error);
    }
  }

  /** Another of this person's devices may take the next revision first. Read again and retry. */
  private async retrying(write: () => Promise<Result>): Promise<Result> {
    for (let attempt = 1; ; attempt++) {
      const result = await write();
      if (result.ok || result.error.kind !== 'conflict' || attempt === ATTEMPTS) return result;
    }
  }

  private async rows(sql: string, params: ColumnValue[] = []): Promise<Record<string, SqlValue>[]> {
    const rows: Record<string, SqlValue>[] = [];
    for await (const row of this.db.eval(sql, params as SqlValue[])) rows.push(row as Record<string, SqlValue>);
    return rows;
  }
}

const publicKeyOf = (privateKey: string): string => getPublicKey(privateKey, 'ed25519', 'base64url', 'base64url') as string;

const toEvent = (r: Record<string, SqlValue>) => ({
  id: String(r['Id']), seq: Number(r['Seq']), kind: r['Kind'] as 'finish' | 'reopen',
  memberKey: String(r['MemberKey']), at: String(r['At']),
});
