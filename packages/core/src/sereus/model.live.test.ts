import type { CadreNode } from '@serfab/cadre-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ScoreModel } from '../app/score-model.js';
import { scoreKey } from '../app/score-model.js';
import { memoryStore } from '../app/store.js';
import { parseInviteLink } from '../protocol/invite-link.js';
import { startParty, startRelay, until } from '../testing/node-party.js';
import { createLiveModel } from './index.js';

/** The app's model as two people use it, each with a node that is already running. */
describe('the live model', () => {
  let relay: Awaited<ReturnType<typeof startRelay>>;
  const nodes: CadreNode[] = [];
  let ann: ScoreModel;
  let bob: ScoreModel;
  let strandId: string;
  let link: string;
  let game: string;

  const modelFor = async (name: string): Promise<ScoreModel> => {
    const node = await startParty(name, relay.addr, 'offline');
    nodes.push(node);
    const model = createLiveModel({
      node,
      start: async () => undefined,
      on: (event, handler) => {
        const target = node as unknown as Record<'on' | 'off', (e: string, h: unknown) => void>;
        target.on(event, handler);
        return () => target.off(event, handler);
      },
      onRestarted: () => () => undefined,
      relays: () => [relay.addr],
      setRelays: async () => undefined,
      checkRelay: async () => undefined,
    }, memoryStore(), relay.addr);
    await model.start();
    await model.setProfileName(name);
    return model;
  };

  beforeAll(async () => {
    relay = await startRelay();
    [ann, bob] = await Promise.all([modelFor('Ann'), modelFor('Bob')]) as [ScoreModel, ScoreModel];
  });
  afterAll(async () => {
    await Promise.allSettled(nodes.map(node => node.stop()));
    await relay?.stop();
  });

  it('starts a strand', async () => {
    const created = await ann.createStrand('Friends Rummy Group');
    if (!created.ok) throw new Error(created.error.message);
    strandId = created.value;
    expect(ann.strands()).toMatchObject([{ id: strandId, name: 'Friends Rummy Group', state: 'open' }]);
    expect(ann.canInvite(strandId)).toBe(true);
    expect((await ann.strand(strandId)!.players()).map(p => p.name)).toEqual(['Ann']);
  });

  it('invites and joins', async () => {
    const invited = await ann.invite(strandId);
    if (!invited.ok) throw new Error(invited.error.message);
    link = invited.value.link;
    const parsed = parseInviteLink(link)!;
    expect(parsed.strandName).toBe('Friends Rummy Group');
    const stages: string[] = [];
    expect(await bob.join(parsed, stage => stages.push(stage))).toEqual({ ok: true, strandId });
    expect(stages).toEqual(['connecting', 'opening']);
    expect(await bob.strand(strandId)!.setPlayerName('Bobby')).toEqual({ ok: true, value: undefined });
    await until(async () => bob.strands()[0]?.name === 'Friends Rummy Group', "the strand's name");
    await until(async () => (await ann.strand(strandId)!.players()).length === 2, 'Ann to see Bob');
    expect(bob.canInvite(strandId)).toBe(false);
  });

  it('opens a strand it is already on', async () => {
    const stages: string[] = [];
    expect(await bob.join(parseInviteLink(link)!, stage => stages.push(stage))).toEqual({ ok: true, strandId });
    expect(stages).toEqual([]);
  });

  it('refuses what is not an invitation', async () => {
    expect(await bob.join({ invitation: 'A'.repeat(60) }, () => undefined)).toMatchObject({ ok: false, kind: 'not-an-invitation' });
  });

  it('marks a score until it is sent, and tells the other side', async () => {
    const created = await ann.strand(strandId)!.createRegular('Friday rummy', { win: 'low' });
    if (!created.ok) throw new Error(created.error.message);
    game = created.value;
    await until(async () => (await bob.strand(strandId)!.activities()).length === 1, 'the game');
    let changes = 0;
    const stop = ann.watch(strandId, () => { changes++; });
    const strand = bob.strand(strandId)!;
    const key = scoreKey(game, strand.memberKey, 1);
    let marked = false;
    const unsubscribe = bob.subscribe(() => { marked ||= bob.unsent(strandId).scores.has(key); });
    expect((await strand.setScore(game, strand.memberKey, 1, 15)).ok).toBe(true);
    await until(async () => (await ann.strand(strandId)!.sheet(game))!.rounds.length === 1, 'Ann to see the score');
    await until(() => bob.unsent(strandId).count === 0, 'the queue to empty');
    unsubscribe();
    stop();
    expect(marked).toBe(true);
    expect(bob.unsent(strandId)).toEqual({ count: 0, scores: new Set(), refused: 0, held: false });
    expect(changes).toBeGreaterThan(0);
    await until(() => ann.strands()[0]?.activeGame === 'Friday rummy', 'the game in the list');
  });

  it('carries a photo to another member', async () => {
    const photo = Uint8Array.from({ length: 150_000 }, (_, i) => (i * 31) % 251);
    const strand = bob.strand(strandId)!;
    expect(await strand.addPhoto(game, strand.memberKey, 1, 1, photo)).toMatchObject({ ok: true });
    const seen = () => ann.strand(strandId)!.regular(game).then(a => a!.proofs[0]);
    await until(async () => !!(await seen()), 'Ann to see that there is a photo');
    let bytes: Uint8Array | null = null;
    await until(async () => !!(bytes = await ann.strand(strandId)!.photo((await seen())!.photo)), 'the photo itself');
    expect(bytes).toEqual(photo);
  });

  it('makes a manager of whoever uses a manager invitation, once', async () => {
    const [carl, dora] = await Promise.all([modelFor('Carl'), modelFor('Dora')]) as [ScoreModel, ScoreModel];
    const invited = await ann.invite(strandId, 'manager');
    if (!invited.ok) throw new Error(invited.error.message);
    const managerLink = parseInviteLink(invited.value.link)!;
    expect(managerLink.managerKey).toBeTruthy();
    expect(await carl.join(managerLink, () => undefined)).toEqual({ ok: true, strandId, manager: 'waiting' });
    const carlKey = carl.strand(strandId)!.memberKey;
    await until(async () => (await ann.strand(strandId)!.managerKeys()).includes(carlKey), 'Carl to become a manager');
    expect(await dora.join(managerLink, () => undefined)).toMatchObject({ ok: false, kind: 'spent' });
    await until(async () => (await carl.strand(strandId)!.managerKeys()).includes(carlKey), 'Carl to know it');
    expect(await carl.leave(strandId)).toEqual({ ok: true });
    await until(async () => (await ann.strand(strandId)!.memberKeys()).length === 2, 'Carl to be gone');
  });

  it('will not leave a strand without a manager', async () => {
    expect(await ann.leave(strandId)).toMatchObject({ ok: false, kind: 'only-manager' });
  });

  it('makes a manager, who can then remove a member', async () => {
    const bobKey = bob.strand(strandId)!.memberKey;
    const made = await ann.makeManager(strandId, bobKey);
    if (!made.ok) throw new Error(made.error.message);
    await until(async () => (await bob.strand(strandId)!.managerKeys()).length === 2, 'two managers');
    expect(await ann.leave(strandId)).toEqual({ ok: true });
    expect(ann.strands()).toEqual([]);
    await until(async () => (await bob.strand(strandId)!.memberKeys()).length === 1, 'Ann to be gone');
  });

  it('forgets a strand when the last member leaves', async () => {
    expect(await bob.leave(strandId)).toEqual({ ok: true });
    expect(bob.strands()).toEqual([]);
  });
});
