import { joinScoreStrand, openScoreStrand } from '@score/core/sereus';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, Text } from 'react-native';
import { connections, startTrialNode } from './node';

/** The computer running packages/core/scripts/phone-trial.mjs. The app is launched with its address. */
let host = '';
const phone = String((Platform.constants as { Model?: string }).Model ?? Platform.OS);

async function ask<T>(path: string, body: object = {}): Promise<T> {
  const response = await fetch(`${host}/${path}`, { method: 'POST', body: JSON.stringify({ phone, ...body }) });
  return response.json() as Promise<T>;
}
/** Waits for the host to say go. It holds the reply until then. */
const gate = (name: string): Promise<unknown> => ask('gate', { name });

async function run(log: (line: string) => void): Promise<void> {
  const step = async <T,>(what: string, work: () => Promise<T>): Promise<T> => {
    const started = Date.now();
    const value = await work();
    const ms = Date.now() - started;
    log(`${what}: ${ms} ms`);
    await ask('report', { what, ms });
    return value;
  };
  const until = async (check: () => Promise<boolean>): Promise<void> => {
    const deadline = Date.now() + 120_000;
    while (!(await check())) {
      if (Date.now() > deadline) throw new Error('Timed out');
      await new Promise<void>(resolve => setTimeout(resolve, 100));
    }
  };

  host = (await Linking.getInitialURL()) ?? '';
  if (!host) throw new Error('Launch with the address of the computer: see trial/README.md');
  const { relay, invitation, direct } = await ask<{ relay: string; invitation: string; direct: boolean }>('hello');
  const node = await step('start', () => startTrialNode(relay, direct));
  await step('reachable', () => until(async () => node.getMultiaddrs().length > 0));
  await gate('join');
  const strandId = await step('join', () => joinScoreStrand(node, invitation));
  const strand = await openScoreStrand(node, strandId);
  await gate('name');
  await step('register name', () => strand.setPlayerName(phone));
  await gate('play');
  await step('see the game', () => until(async () => (await strand.activities()).length > 0));
  const game = (await strand.activities())[0]!.id;
  const score = async (round: number): Promise<void> => {
    const result = await strand.setScore(game, strand.memberKey, round, round);
    if (!result.ok) throw new Error(result.error.message);
  };
  await step('read the sheet', () => strand.sheet(game));
  for (const round of [1, 2, 3]) {
    await gate(`round ${round}`);
    await step(`score ${round}`, () => score(round));
  }
  await gate('offline');
  await node.setStrandOfflineMode(strandId, 'offline');
  for (const round of [4, 5, 6]) await step(`score ${round}, saved here first`, () => score(round));
  await step('those delivered', async () => { await node.getStrand(strandId)?.database?.offline?.whenDrained(); });
  const agreed = (rounds: number): Promise<void> => until(async () => {
    const sheet = await strand.sheet(game);
    return sheet!.rounds.length === rounds && sheet!.columns.every(c => c.missing === 'none');
  });
  await step('everyone agrees', () => agreed(6));
  await step('read the full sheet', () => strand.sheet(game));
  await ask('report', { what: `connections: ${connections(node)}`, ms: 0 });
  await gate('relay gone');
  await ask('report', { what: `connections: ${connections(node)}`, ms: 0 });
  await step('score 7, saved here first', () => score(7));
  // The computer may have lost its connections with the relay, so it isn't waited for.
  const phonesAgree = (round: number): Promise<void> => until(async () => {
    const sheet = await strand.sheet(game);
    return sheet!.columns.every(c => c.player.name === 'Host' || c.cells.some(cell => cell.round === round && cell.points !== null));
  });
  await step('the phones agree on round 7', () => phonesAgree(7));
  await new Promise<void>(resolve => setTimeout(resolve, 20_000));
  await ask('report', { what: `connections: ${connections(node)}`, ms: 0 });
  await step('score 8, saved here first', () => score(8));
  await step('the phones agree on round 8', () => phonesAgree(8));
  await ask('done');
}

export function Trial() {
  const [lines, setLines] = useState<string[]>([phone]);
  useEffect(() => {
    const log = (line: string): void => setLines(all => [...all, line]);
    run(log).catch(async error => {
      const text = String((error as Error)?.stack ?? error);
      log(text);
      await ask('report', { what: `FAILED ${text}`, ms: 0 });
      await ask('done');
    });
  }, []);
  return <ScrollView contentInsetAdjustmentBehavior="automatic"><Text style={{ padding: 40 }}>{lines.join('\n')}</Text></ScrollView>;
}
