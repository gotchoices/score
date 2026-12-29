/** Why a write was refused. Apps turn these into text. */
export type ErrorKind =
  /** Only the strand's managers may do this. */
  | 'not-manager'
  /** Not this member's score or player, or the member is no longer on the strand. */
  | 'not-keeper'
  /** Only the activity's creator may change it. */
  | 'not-creator'
  /** The keeper can't verify a score they entered. */
  | 'own-entry'
  /** There is no such score, or it was cleared. */
  | 'no-score'
  | 'activity-finished'
  | 'topic-closed'
  /** The topic takes one answer from each person. */
  | 'already-answered'
  /** This person is no longer on the strand. */
  | 'not-member'
  /** Another member still has the activity. */
  | 'still-in-use'
  /** Something of that name is there already. */
  | 'duplicate'
  | 'invalid-input'
  /** Another device changed the same thing first, repeatedly. */
  | 'conflict'
  /** Anything else, such as no connection. `message` has the details. */
  | 'failed';

export type Result<T = void> =
  | { ok: true; value: T }
  | { ok: false; error: { kind: ErrorKind; message: string } };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (kind: ErrorKind, message: string): Result<never> => ({ ok: false, error: { kind, message } });

/** The database names the rule that refused a write. */
const RULES: [RegExp, ErrorKind][] = [
  [/\b(ByManager|CreatorIsManager|WithdrawnByManager)\b/, 'not-manager'],
  [/\bNotOwnEntry\b/, 'own-entry'],
  [/\bNotCleared\b/, 'no-score'],
  [/\bOneTimeIsFinal\b/, 'already-answered'],
  [/\bKeyFitsTopic\b/, 'not-member'],
  [/\bPurgeAgreed\b/, 'still-in-use'],
  [/\bByCreator\b/, 'not-creator'],
  [/\b(ByKeeper|ByMember|ByVerifier|ByInvitee|IdentityFixed)\b/, 'not-keeper'],
  [/\b(NextRevision|FirstRevision|NextStep)\b|UNIQUE constraint|primary key/i, 'conflict'],
  [/CHECK constraint/i, 'invalid-input'],
];

export function refusal(error: unknown): Result<never> {
  const message = error instanceof Error ? error.message : String(error);
  return fail(RULES.find(([pattern]) => pattern.test(message))?.[1] ?? 'failed', message);
}
