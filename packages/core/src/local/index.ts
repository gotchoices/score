import { generatePrivateKey, getPublicKey } from '@optimystic/quereus-plugin-crypto';
import type { Database, SqlValue } from '@quereus/quereus';
import { type NewTopic, memoryAnswerKeys } from '../backend/feedback-topics.js';
import type { Result } from '../backend/result.js';
import { type PhotoStore, ScoreStrand } from '../backend/score-strand.js';
import { TOPIC_DEFAULTS, type TopicKind, type TopicSettings } from '../model/feedback.js';
import type { Player, RegularActivity } from '../model/types.js';
import { signRow, type Signer } from '../protocol/sign.js';
import { type ColumnValue, type SignedTable } from '../protocol/signed-fields.js';
import { createLocalDatabase } from './database.js';
import * as samples from './samples.js';

export { samples };
export { createLocalDatabase } from './database.js';

export function makeSigner(): Signer {
  const privateKeyB64 = generatePrivateKey('ed25519', 'base64url') as string;
  return { privateKeyB64, publicKeyB64: getPublicKey(privateKeyB64, 'ed25519', 'base64url', 'base64url') as string };
}

export interface LocalStrand {
  db: Database;
  activityId: string;
  /** The strand as one of the sample's members sees it, by the readable key used in samples.ts. */
  as(member: string): ScoreStrand;
}

/** A strand in a local database with these players on it, and no activities. The first is its manager. */
async function openStrand(strandName: string, players: readonly Player[]) {
  const keepers = [...new Set(players.map(p => p.keeperKey))];
  const signers = new Map(keepers.map(k => [k, makeSigner()]));
  const signer = (key: string): Signer => {
    const found = signers.get(key);
    if (!found) throw new Error(`The sample has no member "${key}"`);
    return found;
  };
  const publicKey = (key: string): string => signers.get(key)?.publicKeyB64 ?? key;
  const photos = new Map<string, Uint8Array>();
  const photoStore: PhotoStore = {
    async put(bytes) {
      const ref = `sample-photo-${photos.size + 1}`;
      photos.set(ref, bytes);
      return ref;
    },
    async get(ref) {
      const bytes = photos.get(ref);
      if (!bytes) throw new Error('This photo is on another device');
      return bytes;
    },
  };

  const answerKeys = new Map(keepers.map(k => [k, memoryAnswerKeys()]));
  const keysOf = (member: string) => answerKeys.get(member);

  const founder = signer(keepers[0]!);
  const db = await createLocalDatabase(keepers.map(publicKey), [founder.publicKeyB64]);
  const write = async (table: SignedTable, by: Signer, row: Record<string, ColumnValue>, unsigned = {}): Promise<void> => {
    const full = { ...row, ...unsigned, Signature: signRow(by, table, row) };
    await db.exec(
      `insert into App.${table} (${Object.keys(full).join(', ')}) values (${Object.keys(full).map(() => '?').join(', ')})`,
      Object.values(full) as SqlValue[]);
  };

  await write('StrandInfo', founder, { Name: strandName, Revision: 1 }, { SignerKey: founder.publicKeyB64 });
  for (const p of players) {
    await write('Player', signer(p.keeperKey), {
      Id: publicKey(p.id), KeeperKey: publicKey(p.keeperKey), Name: p.name, Avatar: null, Revision: 1,
    });
  }
  // One set of keys for each member, as each has a device.
  const strands = new Map<string, ScoreStrand>();
  const as = (member: string, now?: () => string): ScoreStrand => {
    const known = strands.get(member);
    if (known && !now) return known;
    const strand = new ScoreStrand(db, signer(member), undefined, now, undefined, photoStore, keysOf(member));
    if (!now) strands.set(member, strand);
    return strand;
  };
  return { db, keepers, founder, signer, publicKey, write, as };
}

/** Writes a sample game to a local database, each row signed by whoever would have written it. */
export async function openSample(sample: RegularActivity, name = 'Friday rummy'): Promise<LocalStrand> {
  const { db, keepers, founder, signer, publicKey, write, as } = await openStrand('Friends Rummy Group', sample.players);
  const keeperOf = (playerId: string): Signer => signer(sample.players.find(p => p.id === playerId)?.keeperKey ?? playerId);
  const activityId = 'sample';
  const started = '2026-12-25T19:00:00.000Z';
  await write('Activity', founder, {
    Id: activityId, Type: 'regular', Name: name, Settings: JSON.stringify(sample.settings),
    CreatorKey: founder.publicKeyB64, CreatedAt: started, Revision: 1,
  });
  for (const p of sample.participation) {
    await write('Participation', keeperOf(p.playerId), {
      ActivityId: activityId, PlayerId: publicKey(p.playerId), Suspended: p.suspended ? 1 : 0, Revision: 1,
    });
  }
  for (const e of [...sample.entries].sort((a, b) => a.revision - b.revision)) {
    await write('ScoreEntry', keeperOf(e.playerId), {
      ActivityId: activityId, PlayerId: publicKey(e.playerId), Round: e.round, Revision: e.revision, Points: e.points, At: e.at,
    });
  }
  for (const v of [...sample.verifications].sort((a, b) => a.step - b.step)) {
    await write('Verification', signer(v.verifierKey), {
      ActivityId: activityId, PlayerId: publicKey(v.playerId), Round: v.round, Revision: v.revision,
      VerifierKey: publicKey(v.verifierKey), Step: v.step, Confirmed: v.confirmed ? 1 : 0, At: v.at,
    });
  }
  for (const p of sample.proofs) {
    await write('Proof', keeperOf(p.playerId), {
      Id: p.id, ActivityId: activityId, PlayerId: publicKey(p.playerId), Round: p.round, Revision: p.revision, Photo: p.photo, At: p.at,
    });
  }
  for (const e of sample.events) {
    await write('ActivityEvent', signer(e.memberKey), {
      Id: e.id, ActivityId: activityId, Seq: e.seq, Kind: e.kind, MemberKey: publicKey(e.memberKey), At: e.at,
    });
  }

  // Members removed from the strand in the sample are taken off the list once their rows are in.
  for (const key of keepers.filter(k => !sample.memberKeys.includes(k))) {
    await db.exec('delete from Strand.Member where Key = ?', [publicKey(key)]);
  }
  return { db, activityId, as };
}

const worked = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`The sample could not be written: ${result.error.message}`);
  return result.value;
};

/** A topic with what its kind starts with. */
export const sampleTopic = (prompt: string, kind: TopicKind, settings: Partial<TopicSettings> = {}, more: Partial<NewTopic> = {}): NewTopic => {
  const { fadeMinutes, ...defaults } = TOPIC_DEFAULTS[kind];
  return { prompt, kind, ...defaults, isOpen: true, settings: { showTotals: 'always', ...(fadeMinutes ? { fadeMinutes } : {}), ...settings }, ...more };
};

export interface LocalFeedback extends LocalStrand {
  /** The sample's topics: `reading`, `pace` and `question`. */
  topics: Record<'reading' | 'pace' | 'question', string>;
  /** A member's strand, as it would be at another time. */
  as(member: string, now?: () => string): ScoreStrand;
}

/**
 * Story 13: Ms. Rivera's class, with "Tuesday" and its three topics. Everyone but Sam, the first
 * student, has answered the pace, and all but two have said whether they did the reading.
 */
export async function openFeedbackSample({ students = 6, answered = true } = {}): Promise<LocalFeedback> {
  const { teacher, classOf } = samples;
  const pupils = classOf(students);
  const { db, as } = await openStrand('Period 3', [teacher, ...pupils]);
  const { feedback } = as('rivera');
  const activityId = worked(await as('rivera').createFeedback('Tuesday'));
  const topics = {
    reading: worked(await feedback.add(activityId, sampleTopic('Did you do the reading?', 'yesno'))),
    pace: worked(await feedback.add(activityId, sampleTopic('How is the pace?', 'scale', { low: 'Slow down', high: 'Go faster', steps: 5 }))),
    question: worked(await feedback.add(activityId, sampleTopic('Do you have a question?', 'hand', { comments: true }))),
  };
  if (answered) {
    for (const [i, pupil] of pupils.entries()) {
      if (i === 0) continue;
      const mine = as(pupil.id).feedback;
      worked(await mine.answer(topics.pace, i % 3));
      if (i > 1) worked(await mine.answer(topics.reading, i % 4 ? 1 : 0));
    }
    if (pupils[2]) worked(await as(pupils[2].id).feedback.answer(topics.question, 1, 'What is a denominator?'));
  }
  return { db, activityId, as, topics };
}
/**
 * Story 17: the class's talent show. Everyone but Sam has scored the first two acts, the second is
 * still open, and the third hasn't been on yet.
 */
export async function openContestSample(): Promise<LocalStrand> {
  const { teacher, classOf } = samples;
  const pupils = classOf(6);
  const { db, as } = await openStrand('Period 3', [teacher, ...pupils]);
  const { feedback } = as('rivera');
  const activityId = worked(await as('rivera').createFeedback('Talent show'));
  worked(await feedback.addRatings(activityId, {
    entries: ['The Jugglers', 'Mia sings', 'Card tricks'], questions: ['Skill', 'Fun'], top: 10,
    anonymous: true, oneTime: false, isOpen: false, showTotals: 'afterAnswer',
  }));
  for (const [act, base] of [['The Jugglers', 5], ['Mia sings', 7]] as const) {
    worked(await feedback.setEntryOpen(activityId, act, true));
    const entry = (await feedback.view(activityId))!.items.find(i => i.entry?.name === act)!.entry!;
    for (const [i, pupil] of pupils.entries()) {
      if (i) for (const { topic } of entry.topics) worked(await as(pupil.id).feedback.answer(topic.id, base + (i % 3)));
    }
    if (act === 'The Jugglers') worked(await feedback.setEntryOpen(activityId, act, false));
  }
  return { db, activityId, as };
}
export { createSampleModel, type SampleOptions } from './sample-model.js';
