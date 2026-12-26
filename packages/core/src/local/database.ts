import cryptoPlugin from '@optimystic/quereus-plugin-crypto/plugin';
import { Database, registerPlugin } from '@quereus/quereus';
import { SCORE_SCHEMA_QSQL } from '../protocol/schema.generated.js';

/**
 * An in-memory database with the Score schema. `Strand.Member` and `Strand.Manager` are plain
 * stand-ins for Sereus's tables, and `contentref` stands in for `blobref`. Our own rules are the real
 * ones; nothing here says anything about joining, syncing or Sereus's rules.
 */
export async function createLocalDatabase(memberKeys: string[], managerKeys: string[]): Promise<Database> {
  const db = new Database();
  await registerPlugin(db, cryptoPlugin);
  await db.exec(`declare schema Strand {
    table Member (Key text primary key);
    table Manager (MemberKey text primary key);
  } apply schema Strand;`);
  await db.exec(`declare schema App {\n${SCORE_SCHEMA_QSQL.replace(/\bblobref\b/g, 'contentref')}\n}`);
  await db.exec('apply schema App');
  for (const key of memberKeys) await db.exec('insert into Strand.Member values (?)', [key]);
  for (const key of managerKeys) await db.exec('insert into Strand.Manager values (?)', [key]);
  return db;
}
