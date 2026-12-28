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

describe('changing a game', () => {
  it('is for its creator', async () => {
    const { as, activityId } = await openSample(samples.fridayRummy);
    const ann = as('ann');
    expect((await ann.game(activityId))!.mine).toBe(true);
    expect((await as('bob').game(activityId))!.mine).toBe(false);
    expect(kind(await as('bob').updateRegular(activityId, 'Mine', { win: 'high' }))).toBe('not-creator');
    value(await ann.updateRegular(activityId, ' Late rummy ', { win: 'high', target: 100 }));
    const game = (await as('bob').game(activityId))!;
    expect(game.name).toBe('Late rummy');
    expect(game.activity.settings).toEqual({ win: 'high', target: 100 });
    expect(game.sheet.columns.find(c => c.player.name === 'Bob')!.rank).toBe(1);
    value(await ann.updateRegular(activityId, 'Late rummy', { win: 'low' }));
    expect((await ann.game(activityId))!.activity.settings).toEqual({ win: 'low' });
  });
});

describe('manager invitations', () => {
  const later = (): string => new Date(Date.now() + 3_600_000).toISOString();
  it('are used once, and leave the newcomer waiting', async () => {
    const { as } = await openSample(samples.fridayRummy);
    const [ann, bob, carla] = [as('ann'), as('bob'), as('carla')];
    expect(kind(await bob.addManagerInvite(later()))).toBe('not-manager');
    const key = value(await ann.addManagerInvite(later()));
    value(await bob.claimManager(key));
    value(await bob.claimManager(key));
    expect(kind(await carla.claimManager(key))).toBe('conflict');
    expect(await ann.waitingManagers()).toEqual([bob.memberKey]);
  });
  it('are noticed from someone who joined since the members were last read', async () => {
    const { as, db } = await openSample(samples.fridayRummy);
    const [ann, bob] = [as('ann'), as('bob')];
    const key = value(await ann.addManagerInvite(later()));
    await db.exec('delete from Strand.Member where Key = ?', [bob.memberKey]);
    expect(await ann.memberKeys(true)).not.toContain(bob.memberKey);
    await db.exec('insert into Strand.Member values (?)', [bob.memberKey]);
    value(await bob.claimManager(key));
    expect(await ann.waitingManagers()).toEqual([bob.memberKey]);
  });
  it('count for nothing once expired, and can be withdrawn', async () => {
    const { as } = await openSample(samples.fridayRummy);
    const [ann, bob] = [as('ann'), as('bob')];
    value(await bob.claimManager(value(await ann.addManagerInvite('2020-01-01T00:00:00.000Z'))));
    expect(await ann.waitingManagers()).toEqual([]);
    const key = value(await ann.addManagerInvite(later()));
    expect(kind(await bob.withdrawManagerInvite(key))).toBe('not-manager');
    value(await ann.withdrawManagerInvite(key));
    expect((await bob.claimManager(key)).ok).toBe(false);
  });
});

describe('photos', () => {
  it('belong to one version of a score, and come from its keeper', async () => {
    const { as, activityId } = await openSample(samples.fridayRummy);
    const [ann, bob] = [as('ann'), as('bob')];
    const bytes = Uint8Array.of(1, 2, 3);
    expect(kind(await ann.addPhoto(activityId, bob.memberKey, 1, 1, bytes))).toBe('not-keeper');
    value(await bob.addPhoto(activityId, bob.memberKey, 1, 1, bytes));
    const cell = async () => (await ann.sheet(activityId))!.columns.find(c => c.player.name === 'Bob')!.cells[0]!;
    expect((await cell()).photos).toBe(1);
    expect(await ann.photo((await ann.regular(activityId))!.proofs[0]!.photo)).toEqual(bytes);
    expect(await ann.photo('elsewhere')).toBeNull();
    value(await bob.setScore(activityId, bob.memberKey, 1, 14));
    expect((await cell()).photos).toBe(0);
  });
});

describe('membership', () => {
  it('says so when this member has been removed, but not after a single read', async () => {
    const { db, as } = await openSample(samples.newGame);
    const carla = as('carla');
    let told = 0;
    carla.onMembership = () => { told++; };
    await carla.memberKeys(true);
    await db.exec('delete from Strand.Member where Key = ?', [carla.memberKey]);
    await carla.memberKeys(true);
    expect([carla.removed, told]).toEqual([false, 1]);
    await carla.memberKeys(true);
    expect([carla.removed, told]).toEqual([true, 2]);
    await carla.memberKeys(true);
    expect(told).toBe(2);
  });

  it('stops offering anything to someone Sereus says was removed, whatever the member list says', async () => {
    const { as, activityId } = await openSample(samples.newGame);
    const carla = as('carla');
    await carla.memberKeys(true);
    carla.markRemoved();
    await carla.memberKeys(true);
    expect(carla.removed).toBe(true);
    expect((await carla.regular(activityId))!.memberKeys).not.toContain(carla.memberKey);
    carla.markRemoved(false);
    expect([carla.removed, (await carla.memberKeys()).includes(carla.memberKey)]).toEqual([false, true]);
  });

  it('notices becoming a manager within seconds', async () => {
    const { db, as } = await openSample(samples.newGame);
    const [ann, bob] = [as('ann'), as('bob')];
    const invite = value(await ann.addManagerInvite('2099-01-01T00:00:00.000Z'));
    value(await bob.claimManager(invite));
    expect(await bob.waitingManagers()).toEqual([bob.memberKey]);
    const told = new Promise<void>(resolve => { bob.onMembership = resolve; });
    await db.exec('insert into Strand.Manager values (?)', [bob.memberKey]);
    await told;
    expect(await bob.managerKeys()).toContain(bob.memberKey);
  });

  it('looks at the members again when a new player appears', async () => {
    const { db, as } = await openSample({ ...samples.newGame, memberKeys: ['ann', 'bob'] });
    const ann = as('ann');
    const carla = as('carla');
    expect(await ann.memberKeys()).toHaveLength(2);
    const told = new Promise<void>(resolve => { ann.onMembership = resolve; });
    await db.exec('insert into Strand.Member values (?)', [carla.memberKey]);
    await ann.players();
    await told;
    expect(await ann.memberKeys()).toContain(carla.memberKey);
  });
});
