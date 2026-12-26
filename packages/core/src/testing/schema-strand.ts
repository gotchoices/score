import type { Database, SqlValue } from '@quereus/quereus';
import { createLocalDatabase } from '../local/database.js';
import { makeSigner } from '../local/index.js';
import { signRow, type Signer } from '../protocol/sign.js';
import { type ColumnValue, type SignedTable, SIGNED_COLUMNS } from '../protocol/signed-fields.js';

export type Row = Record<string, ColumnValue>;
export interface Person extends Signer { key: string }

export function makePerson(): Person {
  const signer = makeSigner();
  return { ...signer, key: signer.publicKeyB64 };
}

/** The schema in a local database, with raw signed writes that a correct app would never make. */
export class SchemaStrand {
  private constructor(readonly db: Database) {}

  static async create(members: Person[], managers: Person[]): Promise<SchemaStrand> {
    return new SchemaStrand(await createLocalDatabase(members.map(m => m.key), managers.map(m => m.key)));
  }

  exec(sql: string, params: ColumnValue[] = []): Promise<void> {
    return this.db.exec(sql, params as SqlValue[]);
  }

  /** Inserts a row signed by `signer`. Columns that are stored but not signed go in `unsigned`. */
  insert(table: SignedTable, signer: Person, row: Row, unsigned: Row = {}): Promise<void> {
    const signatureColumn = table === 'ManagerClaim' ? 'InviteSignature' : 'Signature';
    const all: Row = { ...row, ...unsigned, [signatureColumn]: signRow(signer, table, row) };
    const columns = Object.keys(all);
    return this.exec(
      `insert into App.${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`,
      Object.values(all),
    );
  }

  /** Replaces the row matching `where` with `row`, signed by `signer`. */
  update(table: SignedTable, signer: Person, row: Row, where: Row): Promise<void> {
    const set = [...SIGNED_COLUMNS[table], 'Signature'];
    const values = [...SIGNED_COLUMNS[table].map(c => row[c]!), signRow(signer, table, row)];
    return this.exec(
      `update App.${table} set ${set.map(c => `${c} = ?`).join(', ')}
       where ${Object.keys(where).map(c => `${c} = ?`).join(' and ')}`,
      [...values, ...Object.values(where)],
    );
  }

  async count(table: string): Promise<number> {
    for await (const row of this.db.eval(`select count(*) as n from App.${table}`)) return Number(row['n']);
    return 0;
  }

  async transaction(work: () => Promise<void>): Promise<void> {
    await this.exec('begin');
    try {
      await work();
      await this.exec('commit');
    } catch (error) {
      await this.exec('rollback').catch(() => undefined);
      throw error;
    }
  }
}
