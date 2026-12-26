/**
 * What each row's signature covers. The lists must match the constraints in
 * design/specs/domain/schema.qsql, in the same order; schema.test.ts writes every kind of row to
 * catch a difference.
 */
export const SIGNED_COLUMNS = {
  StrandInfo: ['Name', 'Revision'],
  Player: ['Id', 'KeeperKey', 'Name', 'Avatar', 'Revision'],
  ManagerInvite: ['Key', 'ExpiresAt', 'SignerKey'],
  ManagerClaim: ['InviteKey', 'MemberKey'],
  Activity: ['Id', 'Type', 'Name', 'Settings', 'CreatorKey', 'CreatedAt', 'Revision'],
  ActivityRemoval: ['ActivityId', 'MemberKey', 'Removed', 'Revision'],
  ActivityEvent: ['Id', 'ActivityId', 'Seq', 'Kind', 'MemberKey', 'At'],
  Participation: ['ActivityId', 'PlayerId', 'Suspended', 'Revision'],
  ScoreEntry: ['ActivityId', 'PlayerId', 'Round', 'Revision', 'Points', 'At'],
  Verification: ['ActivityId', 'PlayerId', 'Round', 'Revision', 'VerifierKey', 'Step', 'Confirmed', 'At'],
  Proof: ['Id', 'ActivityId', 'PlayerId', 'Round', 'Revision', 'Photo', 'At'],
  Topic: [
    'Id', 'ActivityId', 'Position', 'Prompt', 'Kind', 'Anonymous', 'OneTime', 'Settings', 'IsOpen', 'Revision',
  ],
  Answer: ['TopicId', 'AnswerKey', 'ActivityId', 'Value', 'Comment', 'At', 'Revision'],
} as const;

export type SignedTable = keyof typeof SIGNED_COLUMNS;
export type ColumnValue = string | number | null;

/** The values to digest and sign for a row: the table's tag, then its columns in order. */
export function signedFields(table: SignedTable, row: Readonly<Record<string, ColumnValue>>): ColumnValue[] {
  return [
    `Score.${table}`,
    ...SIGNED_COLUMNS[table].map(column => {
      const value = row[column];
      if (value === undefined) throw new Error(`${table}.${column} is missing`);
      return value;
    }),
  ];
}

/** The values to sign to withdraw an unused manager invitation. */
export const withdrawInviteFields = (inviteKey: string): ColumnValue[] => ['Score.ManagerInvite.withdraw', inviteKey];
