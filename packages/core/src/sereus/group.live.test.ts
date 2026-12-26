import type { CadreNode } from '@serfab/cadre-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ScoreStrand } from '../backend/score-strand.js';
import { startParty, startRelay, until } from '../testing/node-party.js';
import { foundScoreStrand, inviteToStrand, joinScoreStrand, leaveMembership, openScoreStrand, promote } from './index.js';

/** GROUP sets how many people, the creator included. STAGGER_MS spaces out their joins. */
const GROUP = Number(process.env['GROUP'] ?? 4);
/** OFFLINE=1 lets a score be saved on the device first, and sent in the background. */
const OFFLINE = process.env['OFFLINE'] === '1';
const STAGGER_MS = Number(process.env['STAGGER_MS'] ?? 0);
const report: string[] = [];
const spread = (what: string, ms: number[]): void => {
  const sorted = [...ms].sort((a, b) => a - b);
  report.push(`${what}: fastest ${sorted[0]}, median ${sorted[sorted.length >> 1]}, slowest ${sorted.at(-1)} ms`);
};
const clock = async (work: Promise<unknown>): Promise<number> => {
  const started = Date.now();
  await work;
  return Date.now() - started;
};

describe(`a group of ${GROUP}`, () => {
  let relay: Awaited<ReturnType<typeof startRelay>>;
  let nodes: CadreNode[] = [];
  let strandId: string;
  let game: string;
  let strands: ScoreStrand[] = [];

  beforeAll(async () => {
    relay = await startRelay();
    nodes = await Promise.all(Array.from({ length: GROUP }, (_, i) => startParty(`p${i}`, relay.addr)));
    strandId = await foundScoreStrand(nodes[0]!);
  });
  afterAll(async () => {
    console.log(`\n${GROUP} people\n${report.join('\n')}\n`);
    await Promise.allSettled(nodes.map(node => node.stop()));
    await relay?.stop();
  });

  it('joins with one invitation', async () => {
    const invitation = await inviteToStrand(nodes[0]!, strandId, { uses: GROUP, expiresInMs: 3_600_000 });
    const started = Date.now();
    const cpu = process.cpuUsage();
    const joined = await Promise.allSettled(nodes.slice(1).map(async (node, i) => {
      await new Promise(resolve => setTimeout(resolve, i * STAGGER_MS));
      const ms = await clock(joinScoreStrand(node, invitation));
      console.log(`person ${i + 1} joined in ${ms} ms, at ${Date.now() - started} ms`);
      return ms;
    }));
    const used = process.cpuUsage(cpu);
    report.push(`CPU while joining: ${Math.round((used.user + used.system) / 10 / (Date.now() - started))}% of a core`);
    const failures = joined.flatMap(j => (j.status === 'rejected' ? [String(j.reason)] : []));
    spread('join', joined.flatMap(j => (j.status === 'fulfilled' ? [j.value] : [])));
    expect(failures).toEqual([]);
    strands = await Promise.all(nodes.map(node => openScoreStrand(node, strandId)));
    const registered = await Promise.all(strands.map(async (s, i) => {
      let error = '';
      const ms = await clock(s.setPlayerName(`Player ${i}`).then(r => { if (!r.ok) error = r.error.message; }));
      return { ms, error };
    }));
    spread('register, all at once', registered.map(r => r.ms));
    expect(registered.map(r => r.error).filter(Boolean)).toEqual([]);
    report.push(`everyone sees everyone: ${await until(async () =>
      (await Promise.all(strands.map(s => s.players()))).every(p => p.length === GROUP), 'all players')} ms later`);
  }, 240_000);

  it('scores each round at the same moment', async () => {
    const created = await strands[0]!.createRegular('Game', { win: 'high' });
    if (!created.ok) throw new Error(created.error.message);
    game = created.value;
    await until(async () => (await Promise.all(strands.map(s => s.activities()))).every(a => a.length === 1), 'the game');
    if (OFFLINE) await Promise.all(nodes.map(node => node.setStrandOfflineMode(strandId, 'offline')));
    for (const round of [1, 2, 3]) {
      const errors: string[] = [];
      const times = await Promise.all(strands.map((s, i) =>
        clock(s.setScore(game, s.memberKey, round, i + 1).then(r => { if (!r.ok) errors.push(r.error.message); }))));
      spread(`round ${round}, all at once`, times);
      expect(errors).toEqual([]);
    }
    const started = Date.now();
    const agreed = async (): Promise<boolean> => (await Promise.all(strands.map(s => s.sheet(game)))).every(sheet =>
      sheet!.columns.length === GROUP && sheet!.rounds.length === 3 && sheet!.columns.every(c => c.missing === 'none'));
    report.push(`everyone agrees: ${await until(agreed, 'every sheet to be complete', 100_000)} ms later`);
    if (OFFLINE) await Promise.all(nodes.map(node => node.getStrand(strandId)?.database?.offline?.whenDrained()));
    if (OFFLINE) await Promise.all(nodes.map(node => node.setStrandOfflineMode(strandId, 'online')));
    report.push(`all delivered: ${Date.now() - started} ms`);
  }, 150_000);

  it('goes on when the creator hands over and leaves', async () => {
    await promote(nodes[0]!, strandId, strands[1]!.memberKey);
    await until(async () => (await strands[1]!.managerKeys()).length === 2, 'a second manager');
    await leaveMembership(nodes[0]!, strandId);
    await until(async () => (await strands[1]!.memberKeys()).length === GROUP - 1, 'the creator to be gone');
    await nodes[0]!.stop();
    const result = await strands[1]!.setScore(game, strands[1]!.memberKey, 4, 9);
    expect(result).toEqual({ ok: true, value: undefined });
    const last = strands.at(-1)!;
    report.push(`a score after the creator's device is off arrives: ${await until(async () =>
      (await last.sheet(game))!.rounds.length === 4, 'round 4')} ms later`);
    const next = await strands[1]!.createRegular('Next game', { win: 'high' });
    expect(next.ok).toBe(true);
  });
});
