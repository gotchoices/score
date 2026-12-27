import type { CadreNode } from '@serfab/cadre-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ScoreModel } from '../app/score-model.js';
import { memoryStore } from '../app/store.js';
import { parseInviteLink } from '../protocol/invite-link.js';
import { type Cadron, startCadron } from '../testing/cadron.js';
import { hostOf, startParty, until } from '../testing/node-party.js';
import { createLiveModel } from './index.js';

/** The path of `cadre.js`, from Sereus's cadre-cli. */
const CLI = process.env['CADRON'];

/** An always-on machine in place of a relay: nobody here can be reached except the cadron. */
describe.skipIf(!CLI)('a strand looked after by a cadron, without a relay', () => {
  let cadron: Cadron;
  const nodes = new Map<string, CadreNode>();
  const models = new Map<string, ScoreModel>();
  let strandId: string;
  let game: string;

  const start = async (name: string): Promise<ScoreModel> => {
    const node = await startParty(name, null, 'offline');
    nodes.set(name, node);
    const model = createLiveModel(hostOf(node, null), memoryStore(), '');
    models.set(name, model);
    await model.start();
    await model.setProfileName(name);
    return model;
  };
  const join = async (name: string, link: string): Promise<ScoreModel> => {
    const model = await start(name);
    const joined = await model.join(parseInviteLink(link)!, () => undefined);
    expect(joined).toMatchObject({ ok: true, strandId });
    await model.strand(strandId)!.setPlayerName(name);
    return model;
  };
  const scores = async (name: string): Promise<number> =>
    (await models.get(name)!.strand(strandId)!.sheet(game))?.columns.flatMap(c => c.cells).filter(c => c.points !== null).length ?? 0;
  let link: string;

  beforeAll(async () => {
    [cadron] = await Promise.all([startCadron(CLI!), start('Ann')]);
  }, 60_000);
  afterAll(async () => {
    await Promise.allSettled([...nodes.values()].map(node => node.stop()));
    cadron?.process.kill();
  });

  it('is added after the strand was started', async () => {
    const ann = models.get('Ann')!;
    const created = await ann.createStrand('Friends Rummy Group');
    if (!created.ok) throw new Error(created.error.message);
    strandId = created.value;
    // An invitation from before the cadron can only be answered here, so it isn't offered again.
    const early = await ann.invite(strandId);
    if (early.ok) expect(ann.invitation(strandId)).toEqual(early.value);
    expect(await ann.inspectCadron('nonsense')).toMatchObject({ ok: false, kind: 'not-a-code' });
    expect(await ann.inspectCadron(cadron.code)).toMatchObject({ ok: true, value: { host: '127.0.0.1', anywhere: false } });
    expect(await ann.addCadron(cadron.code)).toEqual({ ok: true, value: undefined });
    expect(ann.invitation(strandId)).toBeNull();
    await until(async () => {
      const list = await ann.cadrons();
      return list.ok && list.value.length === 1 && list.value[0]!.connected;
    }, 'the cadron in the list');
    expect(await ann.inspectCadron(cadron.code)).toMatchObject({ ok: false, kind: 'already-added' });
    await until(() => ann.status().connected, 'Ann to be connected');
  }, 120_000);

  it('lets people join and score', async () => {
    const ann = models.get('Ann')!;
    const invited = await ann.invite(strandId);
    if (!invited.ok) throw new Error(invited.error.message);
    link = invited.value.link;
    await until(() => ann.answeredElsewhere(invited.value), 'the cadron to be able to let people in');
    const bob = await join('Bob', link);
    const made = await ann.strand(strandId)!.createRegular('Rummy', { win: 'low' });
    if (!made.ok) throw new Error(made.error.message);
    game = made.value;
    for (const model of [ann, bob]) {
      await until(async () => !!(await model.strand(strandId)!.sheet(game)), 'the game');
      expect(await model.strand(strandId)!.setScore(game, model.strand(strandId)!.memberKey, 1, 5)).toMatchObject({ ok: true });
    }
    for (const name of ['Ann', 'Bob']) await until(async () => await scores(name) === 2, `both scores at ${name}`);
  }, 150_000);

  it('carries on without the person who started it', async () => {
    await nodes.get('Ann')!.stop();
    nodes.delete('Ann');
    const bob = models.get('Bob')!.strand(strandId)!;
    expect(await bob.setScore(game, bob.memberKey, 2, 7)).toMatchObject({ ok: true });
    await join('Carla', link);
    await until(async () => await scores('Carla') === 3, "Bob's new score at Carla");
  }, 150_000);
});
