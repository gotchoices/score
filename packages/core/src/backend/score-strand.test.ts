import { describe, expect, it } from 'vitest';
import { makeSigner, openSample, samples } from '../local/index.js';
import type { Result } from './result.js';
import { parseRegularSettings, ScoreStrand } from './score-strand.js';

const value = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`${result.error.kind}: ${result.error.message}`);
  return result.value;
};
const kind = (result: Result<unknown>): string => (result.ok ? 'ok' : result.error.kind);
const summary = async (strand: ScoreStrand, id: string) =>
  (await strand.sheet(id))!.columns.map(c => `${c.player.name} ${c.total} ${c.rank} ${c.missing}`);

describe('sample games', () => {
  it.each(Object.entries({
    newGame: samples.newGame, fridayRummy: samples.fridayRummy, lateArrival: samples.lateArrival,
    withStandIn: samples.withStandIn, corrected: samples.corrected, finished: samples.finished,
  }))('%s is accepted by the schema and reads back as written', async (_name, sample) => {
    const local = await openSample(sample);
    const read = (await local.as('ann').regular(local.activityId))!;
    expect(read.entries).toHaveLength(sample.entries.length);
    expect(read.verifications).toHaveLength(sample.verifications.length);
    expect(read.settings).toEqual(sample.settings);
    expect(read.players.map(p => p.name).sort()).toEqual(sample.players.map(p => p.name).sort());
  });
});

describe('a game', () => {
  it('goes from a new strand to a finished sheet', async () => {
    const { as } = await openSample(samples.newGame);
    const [ann, bob, carla] = [as('ann'), as('bob'), as('carla')];
    expect(kind(await bob.createRegular('Hearts', { win: 'low' }))).toBe('not-manager');
    const id = value(await ann.createRegular(' Hearts ', { win: 'low', target: 100 }));
    expect((await bob.activities()).find(a => a.id === id)).toMatchObject({ name: 'Hearts', finished: false, removed: false });

    value(await ann.setScore(id, ann.memberKey, 1, 5));
    value(await bob.setScore(id, bob.memberKey, 1, -3));
    expect(await summary(carla, id)).toEqual(['Ann 5 2 none', 'Bob -3 1 none', 'Carla 0 null mild']);

    value(await carla.finish(id));
    expect(kind(await carla.setScore(id, carla.memberKey, 1, 1))).toBe('activity-finished');
    value(await ann.reopen(id));
    value(await carla.setScore(id, carla.memberKey, 1, 1));
    expect(await summary(ann, id)).toEqual(['Ann 5 3 none', 'Bob -3 1 none', 'Carla 1 2 none']);
  });

  it("refuses to touch another member's score", async () => {
    const { as, activityId } = await openSample(samples.fridayRummy);
    const [ann, bob] = [as('ann'), as('bob')];
    expect(kind(await ann.setScore(activityId, bob.memberKey, 2, 0))).toBe('not-keeper');
    expect(value(await ann.fillBlanks(activityId, bob.memberKey))).toBe(0);
    expect(kind(await ann.setParticipation(activityId, bob.memberKey, true))).toBe('not-keeper');
    expect(kind(await ann.setPlayerName('Robert', bob.memberKey))).toBe('not-keeper');
  });

  it('refuses what is not a whole number', async () => {
    const { as, activityId } = await openSample(samples.newGame);
    for (const points of [1.5, NaN, Infinity]) {
      expect(kind(await as('ann').setScore(activityId, as('ann').memberKey, 1, points))).toBe('invalid-input');
    }
  });

  it('lets a late arrival catch up', async () => {
    const { as, activityId } = await openSample(samples.lateArrival);
    const dan = as('dan');
    expect((await dan.sheet(activityId))!.averageTotal).toBe(64);
    value(await dan.setScore(activityId, dan.memberKey, 1, 64));
    expect(value(await dan.fillBlanks(activityId, dan.memberKey))).toBe(6);
    expect(value(await dan.fillBlanks(activityId, dan.memberKey))).toBe(0);
    expect((await summary(dan, activityId)).find(s => s.startsWith('Dan'))).toBe('Dan 64 2 none');
  });

  it('clears a score, and can enter it again', async () => {
    const { as, activityId } = await openSample(samples.fridayRummy);
    const ann = as('ann');
    expect(kind(await ann.setScore(activityId, ann.memberKey, 9, null))).toBe('no-score');
    value(await ann.setScore(activityId, ann.memberKey, 1, null));
    expect((await ann.sheet(activityId))!.columns[0]).toMatchObject({ total: 30, missing: 'strong' });
    value(await ann.setScore(activityId, ann.memberKey, 1, 6));
    expect((await ann.sheet(activityId))!.columns[0]!.cells[0]).toMatchObject({ points: 6, revision: 3 });
  });
});

describe('verifying', () => {
  it('applies to the version that was seen, until it is taken back or the score changes', async () => {
    const { as, activityId } = await openSample(samples.fridayRummy);
    const [ann, bob] = [as('ann'), as('bob')];
    const verified = async () => (await ann.sheet(activityId))!.columns[0]!.cells[0]!.verifiedBy;
    expect(kind(await ann.setVerified(activityId, ann.memberKey, 1, 1, true))).toBe('own-entry');
    value(await bob.setVerified(activityId, ann.memberKey, 1, 1, true));
    value(await bob.setVerified(activityId, ann.memberKey, 1, 1, true));
    expect(await verified()).toEqual([bob.memberKey]);
    value(await bob.setVerified(activityId, ann.memberKey, 1, 1, false));
    expect(await verified()).toEqual([]);
    value(await bob.setVerified(activityId, ann.memberKey, 1, 1, true));
    value(await ann.setScore(activityId, ann.memberKey, 1, 7));
    expect(await verified()).toEqual([]);
    expect(kind(await bob.setVerified(activityId, bob.memberKey, 9, 1, true))).toBe('own-entry');
    expect((await ann.regular(activityId))!.verifications).toHaveLength(3);
  });
});

describe('players', () => {
  it('can be renamed, and stand-ins join only the games they are added to', async () => {
    const { as, activityId } = await openSample(samples.newGame);
    const bob = as('bob');
    value(await bob.setPlayerName('Bobby'));
    value(await bob.setPlayerName('Rob'));
    const joe = value(await bob.addStandIn('Grandpa Joe'));
    let sheet = (await bob.sheet(activityId))!;
    expect(sheet.columns.map(c => c.player.name)).toEqual(['Ann', 'Carla', 'Rob']);
    expect(sheet.availableStandIns.map(p => p.id)).toEqual([joe]);
    value(await bob.setParticipation(activityId, joe, false));
    value(await bob.setScore(activityId, joe, 1, 4));
    value(await bob.setParticipation(activityId, joe, true));
    sheet = (await bob.sheet(activityId))!;
    expect(sheet.columns.find(c => c.player.id === joe)).toMatchObject({ total: 4, suspended: true, isStandIn: true });
  });

  it('need a name', async () => {
    const { as } = await openSample(samples.newGame);
    expect(kind(await as('bob').setPlayerName('   '))).toBe('invalid-input');
  });
});

describe('clearing away', () => {
  it('deletes a game once every member has removed it, whether or not one has left', async () => {
    const { as, activityId, db } = await openSample(samples.corrected);
    const [ann, bob, carla] = [as('ann'), as('bob'), as('carla')];
    value(await ann.setRemoved(activityId, true));
    value(await bob.setRemoved(activityId, true));
    expect((await ann.activities())[0]).toMatchObject({ removed: true, keptBy: [carla.memberKey] });
    expect(kind(await ann.purge(activityId))).toBe('still-in-use');
    expect((await carla.activities())).toHaveLength(1);
    value(await ann.setRemoved(activityId, false));
    await db.exec('delete from Strand.Member where Key = ?', [carla.memberKey]);
    expect(kind(await ann.purge(activityId))).toBe('still-in-use');
    value(await ann.setRemoved(activityId, true));
    value(await ann.purge(activityId));
    expect(await ann.activities()).toEqual([]);
    expect(await ann.regular(activityId)).toBeNull();
  });
});

describe('settings from another app', () => {
  it('are read leniently', () => {
    expect(parseRegularSettings('not json')).toEqual({ win: 'high' });
    expect(parseRegularSettings('null')).toEqual({ win: 'high' });
    expect(parseRegularSettings('{"win":"best","target":"x"}')).toEqual({ win: 'high' });
    expect(parseRegularSettings('{"win":"low","target":-5,"new":1}')).toEqual({ win: 'low', target: -5 });
  });

  it('are not needed to sign: an outsider is refused whatever they send', async () => {
    const { db, activityId } = await openSample(samples.newGame);
    const eve = new ScoreStrand(db, makeSigner());
    expect(kind(await eve.setPlayerName('Eve'))).toBe('not-keeper');
    expect(kind(await eve.finish(activityId))).toBe('not-keeper');
    expect(kind(await eve.setScore(activityId, eve.memberKey, 1, 1))).not.toBe('ok');
  });
});
