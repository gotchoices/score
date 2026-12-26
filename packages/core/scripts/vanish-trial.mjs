// What the others notice when someone disappears in the middle of a game. Every person is a process of
// their own, so that one can be killed (the app was closed) or frozen (asleep, or out of range).
// READS=1 times each person's reads after that instead of playing on. RELAY=<address> uses that relay, and RELAY=none uses none.
// CADRON=<path of Sereus's cadre.js> gives the first person an always-on machine.
// Usage: node scripts/vanish-trial.mjs [people] [kill|freeze] [how many vanish]
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { foundScoreStrand, inviteToStrand, joinScoreStrand, openScoreStrand } from '../dist/sereus/index.js';
import { decodeNodeClaimPayload } from '@serfab/cadre-core';
import { startCadron } from '../src/testing/cadron.ts';
import { startParty, startRelay, until } from '../src/testing/node-party.ts';

const PATIENCE = 40_000;
if (process.send) await person();
else await trial();

/** One person's app, driven by messages from the trial. */
async function person() {
  let node, strandId, strand;
  const act = {
    start: async (name, relay) => { node = await startParty(name, relay, 'offline'); },
    claim: async code => { await node.claimNode(decodeNodeClaimPayload(code)); },
    found: async () => { strandId = await foundScoreStrand(node); strand = await openScoreStrand(node, strandId); return strandId; },
    invite: async () => inviteToStrand(node, strandId, { uses: 20, expiresInMs: 3_600_000 }),
    join: async invitation => { strandId = await joinScoreStrand(node, invitation); strand = await openScoreStrand(node, strandId); },
    name: async name => { await strand.setPlayerName(name); },
    game: async () => (await strand.createRegular('Rummy', { win: 'low' })).value,
    score: async (game, round, points) => {
      const result = await strand.setScore(game, strand.memberKey, round, points);
      if (!result.ok) throw new Error(result.error.message);
    },
    // Reads the sheet over and over for a while, as the screens do, and says how long each read took.
    reads: async (game, ms) => {
      const until = Date.now() + ms;
      const took = [];
      while (Date.now() < until) { const t = Date.now(); await strand.sheet(game); took.push(((Date.now() - t) / 1000).toFixed(1)); await new Promise(r => setTimeout(r, 1000)); }
      return `${took.join(' ')} (served locally: ${node.getStrand(strandId)?.database?.offline?.queueState().readsServedLocally})`;
    },
    // How many scores this person sees, and how many of their own are still waiting.
    see: async game => ({
      game: !!(await strand.sheet(game)),
      scores: (await strand.sheet(game))?.columns.flatMap(c => c.cells).filter(c => c.points !== null).length ?? 0,
      waiting: node.getStrand(strandId)?.database?.offline?.queueState().depth,
    }),
  };
  process.on('message', async ({ id, what, args }) => {
    try { process.send({ id, value: await act[what](...args) }); } catch (error) { process.send({ id, error: String(error?.message ?? error) }); }
  });
}

async function trial() {
  const [people = '4', how = 'kill', gone = '1'] = process.argv.slice(2);
  const began = Date.now();
  const log = line => console.log(`${((Date.now() - began) / 1000).toFixed(1).padStart(6)}s  ${line}`);
  const relay = process.env.RELAY === 'none' ? { addr: null, stop: async () => undefined } : process.env.RELAY ? { addr: process.env.RELAY, stop: async () => undefined } : await startRelay();
  const add = name => {
    const child = fork(fileURLToPath(import.meta.url), { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    const waiting = new Map();
    let next = 0;
    child.on('message', ({ id, value, error }) => { const w = waiting.get(id); waiting.delete(id); if (error) w.reject(new Error(error)); else w.resolve(value); });
    const ask = (what, ...args) => new Promise((resolve, reject) => { waiting.set(++next, { resolve, reject }); child.send({ id: next, what, args }); });
    return { name, child, ask };
  };
  const timed = async (label, work, limit = 60_000) => {
    const t = Date.now();
    const result = await Promise.race([work().then(() => 'ok', e => `refused: ${e.message.slice(0, 140)}`), new Promise(r => setTimeout(r, limit, 'STILL WAITING'))]);
    log(`${label}: ${((Date.now() - t) / 1000).toFixed(1)}s ${result}`);
  };
  const sees = (who, game, scores) => {
    let last;
    return timed(`  ${who.name} sees ${scores} scores, none waiting`, () =>
      until(async () => { last = await who.ask('see', game); return last.scores >= scores && !last.waiting; }, 'the scores', PATIENCE)
        .catch(() => { throw new Error(`gave up at ${last?.scores} scores, ${last?.waiting} waiting`); }), PATIENCE + 5000);
  };

  const cadron = process.env.CADRON ? await startCadron(process.env.CADRON) : null;
  if (cadron) log(`a cadron is waiting, in ${cadron.dir}`);

  const all = Array.from({ length: Number(people) }, (_, i) => add(`P${i + 1}`));
  try {
    await Promise.all(all.map(p => p.ask('start', p.name, relay.addr)));
    if (cadron) await timed('P1 claims the cadron', () => all[0].ask('claim', cadron.code));
    await all[0].ask('found');
    const invitation = await all[0].ask('invite');
    for (const p of all.slice(1)) {
      await timed(`  ${p.name} joins`, () => until(() => p.ask('join', invitation).then(() => true, error => { p.why = error.message; return false; }), 'the join', PATIENCE)
        .catch(() => { throw new Error(p.why); }), PATIENCE + 5000);
    }
    await Promise.all(all.map(p => p.ask('name', p.name)));
    const game = await all[0].ask('game');
    await Promise.all(all.map(p => until(async () => (await p.ask('see', game)).game, 'the game')));
    log(`${people} people in a game`);
    const round = async (who, n, expected) => {
      await Promise.all(who.map(p => timed(`  ${p.name} saves round ${n}`, () => p.ask('score', game, n, n))));
      await Promise.all(who.map(p => sees(p, game, expected)));
    };
    await round(all, 1, all.length);

    const lost = all.slice(-Number(gone));
    const left = all.slice(0, -Number(gone));
    for (const p of lost) p.child.kill(how === 'kill' ? 'SIGKILL' : 'SIGSTOP');
    log(`${lost.map(p => p.name).join(', ')}: ${how}`);
    if (process.env.READS) {
      await Promise.all(left.map(async p => {
        await timed(`  ${p.name} saves round 2`, () => p.ask('score', game, 2, 2));
        log(`  ${p.name} reads: ${await p.ask('reads', game, 40_000)}`);
        await timed(`  ${p.name} saves round 3`, () => p.ask('score', game, 3, 3));
      }));
      return;
    }
    await round(left, 2, all.length + left.length);
    await round(left, 3, all.length + 2 * left.length);
    const late = add('Late');
    all.push(late);
    await late.ask('start', 'Late', relay.addr);
    await timed('  Late joins', () => late.ask('join', invitation), 90_000);
    if (how === 'freeze') {
      for (const p of lost) p.child.kill('SIGCONT');
      log('they are back');
      await Promise.all(lost.map(p => sees(p, game, all.length - 1 + 2 * left.length)));
    }
  } catch (error) {
    log(`stopped: ${error.message}`);
  } finally {
    for (const p of all) p.child.kill('SIGKILL');
    cadron?.process.kill('SIGKILL');
    await relay.stop();
    process.exit(0);
  }
}
