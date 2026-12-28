import type { CadreNode } from '@serfab/cadre-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ScoreModel } from '../app/score-model.js';
import { scoreKey } from '../app/score-model.js';
import { memoryStore } from '../app/store.js';
import { sampleTopic } from '../local/index.js';
import { parseInviteLink } from '../protocol/invite-link.js';
import { hostOf, startParty, startRelay, until } from '../testing/node-party.js';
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

  const modelFor = async (name: string, store = memoryStore()): Promise<ScoreModel> => {
    const node = await startParty(name, relay.addr, 'offline');
    nodes.push(node);
    const model = createLiveModel(hostOf(node, relay.addr), store, relay.addr);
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
    const unsubscribe = bob.subscribe(() => { marked ||= bob.unsent(strandId).items.has(key); });
    expect((await strand.setScore(game, strand.memberKey, 1, 15)).ok).toBe(true);
    await until(async () => (await ann.strand(strandId)!.sheet(game))!.rounds.length === 1, 'Ann to see the score');
    await until(() => bob.unsent(strandId).count === 0, 'the queue to empty');
    unsubscribe();
    stop();
    expect(marked).toBe(true);
    expect(bob.unsent(strandId)).toEqual({ count: 0, items: new Set(), refused: 0, held: false });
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

  it('carries topics and answers both ways, and marks an answer until it is sent', async () => {
    const [mine, theirs] = [ann.strand(strandId)!, bob.strand(strandId)!];
    const created = await mine.createFeedback('Tuesday');
    if (!created.ok) throw new Error(created.error.message);
    const id = created.value;
    const pace = await mine.feedback.add(id, sampleTopic('How is the pace?', 'scale', { low: 'Slow', high: 'Fast', steps: 5 }));
    const hand = await mine.feedback.add(id, sampleTopic('Questions?', 'hand', { comments: true }));
    if (!pace.ok || !hand.ok) throw new Error('A topic was refused');
    await until(async () => (await theirs.feedback.view(id))?.topics.length === 2, 'Bob to see the topics');
    let marked = false;
    const unsubscribe = bob.subscribe(() => { marked ||= bob.unsent(strandId).items.has(pace.value); });
    expect(await theirs.feedback.answer(pace.value, 0)).toMatchObject({ ok: true });
    expect(await theirs.feedback.answer(hand.value, 1, 'Why?')).toMatchObject({ ok: true });
    const seen = async () => (await mine.feedback.view(id))!.topics;
    await until(async () => (await seen()).every(t => t.count === 1), 'Ann to see the answers');
    expect((await seen())[1]!.hands).toMatchObject([{ name: 'Bobby', comment: 'Why?' }]);
    expect(await theirs.feedback.answer(hand.value, 0)).toMatchObject({ ok: true });
    await until(async () => (await seen())[1]!.count === 0, 'the hand to go down');
    await until(() => bob.unsent(strandId).count === 0, 'the queue to empty');
    unsubscribe();
    expect(marked).toBe(true);
    expect(bob.unsent(strandId)).toMatchObject({ items: new Set(), refused: 0 });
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

  it('remembers being removed after Sereus has forgotten the strand, and can then leave it', async () => {
    const store = memoryStore();
    const eve = await modelFor('Eve', store);
    const created = await eve.createStrand('Old group');
    if (!created.ok) throw new Error(created.error.message);
    eve.strand(created.value)!.markRemoved();
    await until(async () => eve.strands()[0]?.removed === true, 'the removal to be recorded');
    // A node that was never on the strand stands for Sereus after a restart, when it no longer offers it.
    const later = await modelFor('Eve again', store);
    expect(later.strands()).toMatchObject([{ id: created.value, name: 'Old group', removed: true }]);
    expect(await later.leave(created.value)).toEqual({ ok: true });
    expect(later.strands()).toEqual([]);
  });
});
