import type { Database, SqlValue } from '@quereus/quereus';
import { scoreKey } from '../app/score-model.js';
import { signRow, type Signer } from '../protocol/sign.js';
import { type ColumnValue, SIGNED_COLUMNS, type SignedTable } from '../protocol/signed-fields.js';
import { ReadCache } from './read-cache.js';
import { ok, refusal, type Result } from './result.js';

export type Row = Record<string, ColumnValue>;
export type Read = Record<string, SqlValue>;

/**
 * Runs a write that enters scores or answers, so that the caller can follow it until it is delivered.
 * `items` names them: `scoreKey` for a score, and the topic's id for an answer.
 */
export type FollowWrites = (items: string[], write: () => Promise<unknown>) => Promise<unknown>;

const ATTEMPTS = 4;

/** Parses a settings column. Anything unreadable counts as no settings. */
export function settingsObject(json: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch { /* treated as no settings */ }
  return {};
}

/** What is followed until it is delivered. Other writes aren't marked on the screen. */
function followed(table: SignedTable, row: Row): string | null {
  if (table === 'ScoreEntry') return scoreKey(String(row['ActivityId']), String(row['PlayerId']), Number(row['Round']));
  return table === 'Answer' ? String(row['TopicId']) : null;
}

/** Reads a strand's database, and writes rows to it signed by one member, or by another key where one is given. */
export class SignedRows {
  readonly cache = new ReadCache<Read[]>();

  constructor(
    readonly db: Database,
    readonly me: Signer,
    private readonly follow: FollowWrites,
  ) {}

  async read(sql: string, params: ColumnValue[] = []): Promise<Read[]> {
    const rows: Read[] = [];
    for await (const row of this.db.eval(sql, params as SqlValue[])) rows.push(row as Read);
    return rows;
  }

  /** For screens: what was read last, unless one of the tables has changed since. Not to be changed by the caller. */
  look(sql: string, params: ColumnValue[] = []): Promise<readonly Read[]> {
    return this.cache.get(sql, params, () => this.read(sql, params));
  }

  insert(table: SignedTable, row: Row, unsigned: Row = {}, signer = this.me): Promise<Result> {
    return this.insertAll(table, [row], unsigned, signer);
  }

  /** One statement, so all the rows are written or none. */
  insertAll(table: SignedTable, rows: Row[], unsigned: Row = {}, signer = this.me): Promise<Result> {
    const columns = [...SIGNED_COLUMNS[table], ...Object.keys(unsigned), 'Signature'];
    const values = rows.flatMap(row => [
      ...SIGNED_COLUMNS[table].map(c => row[c]!), ...Object.values(unsigned), signRow(signer, table, row),
    ]);
    const tuple = `(${columns.map(() => '?').join(', ')})`;
    return this.write(table, rows, () => this.db.exec(
      `insert into App.${table} (${columns.join(', ')}) values ${rows.map(() => tuple).join(', ')}`,
      values as SqlValue[],
    ));
  }

  /** Writes the row with this key and one revision more than it has, creating it if it isn't there. */
  replace(table: SignedTable, key: Row, values: Row, unsigned: Row = {}, signer = this.me): Promise<Result> {
    const where = Object.keys(key).map(c => `${c} = ?`).join(' and ');
    return this.retrying(async () => {
      const [current] = await this.read(
        `select Revision from App.${table}${where && ` where ${where}`}`, Object.values(key));
      const row: Row = { ...key, ...values, Revision: Number(current?.['Revision'] ?? 0) + 1 };
      if (!current) return this.insert(table, row, unsigned, signer);
      const set: Row = { ...values, Revision: row['Revision']!, ...unsigned, Signature: signRow(signer, table, row) };
      return this.write(table, [row], () => this.db.exec(
        `update App.${table} set ${Object.keys(set).map(c => `${c} = ?`).join(', ')}${where && ` where ${where}`}`,
        [...Object.values(set), ...Object.values(key)] as SqlValue[],
      ));
    });
  }

  private write(table: SignedTable, rows: Row[], write: () => Promise<unknown>): Promise<Result> {
    const items = rows.map(row => followed(table, row)).filter(item => item !== null);
    return this.attempt(async () => {
      try { await (items.length ? this.follow(items, write) : write()); } finally { this.cache.changed(`App.${table}`); }
    });
  }

  async attempt(write: () => Promise<unknown>): Promise<Result> {
    try {
      await write();
      return ok(undefined);
    } catch (error) {
      return refusal(error);
    }
  }

  /** Another of this person's devices may take the next revision first. Read again and retry. */
  async retrying(write: () => Promise<Result>): Promise<Result> {
    for (let attempt = 1; ; attempt++) {
      const result = await write();
      if (result.ok || result.error.kind !== 'conflict' || attempt === ATTEMPTS) return result;
    }
  }
}
