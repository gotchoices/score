import type { CadreNode } from '@serfab/cadre-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Result } from '../backend/result.js';
import type { ScoreStrand } from '../backend/score-strand.js';
import { startParty, startRelay, until } from '../testing/node-party.js';
import { foundScoreStrand, inviteToStrand, joinScoreStrand, leaveMembership, openScoreStrand, promote } from './index.js';

/** Three people on a live strand, in one process, meeting only through a relay. */
const value = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`${result.error.kind}: ${result.error.message}`);
  return result.value;
};
const kind = (result: Result<unknown>): string => (result.ok ? 'ok' : result.error.kind);
const report: string[] = [];
const timed = async <T>(what: string, work: () => Promise<T>): Promise<T> => {
  const started = Date.now();
  const result = await work();
  report.push(`${what}: ${Date.now() - started} ms`);
  return result;
};

describe('a live strand', () => {
  let relay: Awaited<ReturnType<typeof startRelay>>;
  let nodes: CadreNode[] = [];
  let strandId: string;
  let game: string;
  let ann: ScoreStrand;
  let bob: ScoreStrand;
  let carla: ScoreStrand;

  beforeAll(async () => {
    relay = await startRelay();
    nodes = await Promise.all(['ann', 'bob', 'carla'].map(tag => startParty(tag, relay.addr)));
  });
  afterAll(async () => {
    console.log(`\n${report.join('\n')}\n`);
    await Promise.allSettled(nodes.map(node => node.stop()));
    await relay?.stop();
  });

  it('is founded with our schema, and named', async () => {
    strandId = await timed('found the strand', () => foundScoreStrand(nodes[0]!));
    ann = await openScoreStrand(nodes[0]!, strandId);
    value(await timed('name the strand', () => ann.setName('Friends Rummy Group')));
    value(await ann.setPlayerName('Ann'));
  });

  it('is joined by two people at once with one invitation', async () => {
    const invitation = await inviteToStrand(nodes[0]!, strandId, { uses: 20, expiresInMs: 3_600_000 });
    report.push(`invitation: ${invitation.length} characters`);
    await Promise.all([1, 2].map(i => timed(`person ${i} joins`, () => joinScoreStrand(nodes[i]!, invitation))));
    [bob, carla] = await Promise.all([openScoreStrand(nodes[1]!, strandId), openScoreStrand(nodes[2]!, strandId)]) as
      [ScoreStrand, ScoreStrand];
    value(await timed('Bob registers', () => bob.setPlayerName('Bob')));
    value(await timed('Carla registers', () => carla.setPlayerName('Carla')));
    await until(async () => (await ann.players()).length === 3, 'Ann to see all three');
    expect(await bob.name()).toBe('Friends Rummy Group');
  });

  it('carries a game', async () => {
    expect(kind(await bob.createRegular('No', { win: 'low' }))).toBe('not-manager');
    game = value(await timed('create a game', () => ann.createRegular('Friday rummy', { win: 'low' })));
    const total = async (viewer: ScoreStrand, whose: ScoreStrand): Promise<number | undefined> =>
      (await viewer.sheet(game))?.columns.find(c => c.player.id === whose.memberKey)?.total;
    await until(async () => (await bob.activities()).length === 1, 'Bob to see the game');
    await until(async () => (await carla.activities()).length === 1, 'Carla to see the game');

    value(await timed('Bob scores', () => bob.setScore(game, bob.memberKey, 1, 15)));
    report.push(`Ann sees it: ${await until(async () => await total(ann, bob) === 15, 'Ann to see 15')} ms later`);
    report.push(`Carla sees it: ${await until(async () => await total(carla, bob) === 15, 'Carla to see 15')} ms later`);

    await timed('Ann and Carla score at the same moment', async () => {
      const both = await Promise.all([ann.setScore(game, ann.memberKey, 1, 5), carla.setScore(game, carla.memberKey, 1, 7)]);
      both.forEach(value);
    });
    for (const viewer of [ann, bob, carla]) {
      await until(async () => {
        const sheet = await viewer.sheet(game);
        return sheet!.columns.length === 3 && sheet!.columns.every(c => c.total > 0 && c.missing === 'none');
      }, 'everyone to agree');
    }
    expect((await bob.sheet(game))!.columns.map(c => [c.player.name, c.total, c.rank]))
      .toEqual([['Ann', 5, 1], ['Bob', 15, 3], ['Carla', 7, 2]]);
  });

  it("enforces who may write, and keeps a score's history", async () => {
    expect(kind(await bob.setScore(game, ann.memberKey, 2, 0))).toBe('not-keeper');
    expect(kind(await bob.setVerified(game, bob.memberKey, 1, 1, true))).toBe('own-entry');
    value(await carla.setVerified(game, bob.memberKey, 1, 1, true));
    value(await bob.setScore(game, bob.memberKey, 1, 16));
    value(await bob.setScore(game, bob.memberKey, 1, null));
    value(await bob.setScore(game, bob.memberKey, 1, 14));
    await until(async () => (await ann.regular(game))!.entries.filter(e => e.playerId === bob.memberKey).length === 4,
      "Ann to see all of Bob's versions");
    const cell = (await ann.sheet(game))!.columns.find(c => c.player.id === bob.memberKey)!.cells[0]!;
    expect(cell).toMatchObject({ points: 14, revision: 4, verifiedBy: [] });
  });

  it('lets a promoted member create a game', async () => {
    await timed('promote Bob', () => promote(nodes[0]!, strandId, bob.memberKey));
    await until(async () => (await bob.managerKeys()).includes(bob.memberKey), 'Bob to be a manager');
    value(await bob.createRegular('Hearts', { win: 'low' }));
  });

  it('lets a member leave, and then a game be deleted by those who remain', async () => {
    await timed('Carla leaves', () => leaveMembership(nodes[2]!, strandId));
    report.push(`Ann sees that: ${await until(async () => (await ann.memberKeys()).length === 2, 'Carla to be gone')} ms later`);
    await until(async () => (await bob.memberKeys()).length === 2, 'Bob to see Carla gone');
    value(await ann.setScore(game, ann.memberKey, 2, 3));
    const column = (await ann.sheet(game))!.columns.find(c => c.player.id === carla.memberKey)!;
    expect(column).toMatchObject({ total: 7, missing: 'none' });

    value(await ann.setRemoved(game, true));
    expect(kind(await ann.purge(game))).toBe('still-in-use');
    value(await bob.setRemoved(game, true));
    await until(async () => (await ann.activities()).find(a => a.id === game)?.keptBy.length === 0, "Ann to see Bob's removal");
    value(await timed('delete the game', () => ann.purge(game)));
    await until(async () => (await bob.activities()).length === 1, 'the game to be gone for Bob');
  });
});
