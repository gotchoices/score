import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { digest } from '@optimystic/quereus-plugin-crypto';
import cryptoPlugin from '@optimystic/quereus-plugin-crypto/plugin';
import { Database, registerPlugin, type SqlValue } from '@quereus/quereus';
import { SCORE_SCHEMA_QSQL } from '../protocol/schema.generated.js';
import { type ColumnValue, type SignedTable, SIGNED_COLUMNS, signedFields } from '../protocol/signed-fields.js';

export interface Person {
  key: string;
  secret: KeyObject;
}
export type Row = Record<string, ColumnValue>;

export function makePerson(): Person {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return { key: publicKey.export({ format: 'jwk' }).x!, secret: privateKey };
}

export function signValues(person: Person, values: ColumnValue[]): string {
  const hash = digest(values) as string | Uint8Array;
  const bytes = typeof hash === 'string' ? Buffer.from(hash, 'base64url') : hash;
  return sign(null, bytes, person.secret).toString('base64url');
}

/**
 * The Score schema in a local database. `Strand.Member` and `Strand.Manager` are plain stand-ins for
 * Sereus's tables, and `contentref` stands in for `blobref`, so this checks our own rules and nothing
 * about a live strand.
 */
export class SchemaStrand {
  private constructor(readonly db: Database) {}

  static async create(members: Person[], managers: Person[]): Promise<SchemaStrand> {
    const db = new Database();
    await registerPlugin(db, cryptoPlugin);
    await db.exec(`declare schema Strand {
      table Member (Key text primary key);
      table Manager (MemberKey text primary key);
    } apply schema Strand;`);
    await db.exec(`declare schema App {\n${SCORE_SCHEMA_QSQL.replace(/\bblobref\b/g, 'contentref')}\n}`);
    await db.exec('apply schema App');
    for (const m of members) await db.exec('insert into Strand.Member values (?)', [m.key]);
    for (const m of managers) await db.exec('insert into Strand.Manager values (?)', [m.key]);
    return new SchemaStrand(db);
  }

  exec(sql: string, params: ColumnValue[] = []): Promise<void> {
    return this.db.exec(sql, params as SqlValue[]);
  }

  /** Inserts a row signed by `signer`. Columns that are stored but not signed go in `unsigned`. */
  insert(table: SignedTable, signer: Person, row: Row, unsigned: Row = {}): Promise<void> {
    const signatureColumn = table === 'ManagerClaim' ? 'InviteSignature' : 'Signature';
    const all: Row = { ...row, ...unsigned, [signatureColumn]: signValues(signer, signedFields(table, row)) };
    const columns = Object.keys(all);
    return this.exec(
      `insert into App.${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`,
      Object.values(all),
    );
  }

  /** Replaces the row matching `where` with `row`, signed by `signer`. */
  update(table: SignedTable, signer: Person, row: Row, where: Row): Promise<void> {
    const set = [...SIGNED_COLUMNS[table], 'Signature'];
    const values = [...SIGNED_COLUMNS[table].map(c => row[c]!), signValues(signer, signedFields(table, row))];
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
