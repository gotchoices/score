// How feedback holds up as a class grows. Every person is a process of their own. They join one at a time;
// at each size, everyone answers a new topic at the same moment, and the teacher's view is timed.
// RELAY=<address> uses that relay. CADRON=<path of Sereus's cadre.js> gives the teacher an always-on machine.
// Usage: node scripts/class-trial.mjs [sizes, 6,12,20,30]      Sizes count the teacher.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodeNodeClaimPayload } from '@serfab/cadre-core';
import { foundScoreStrand, inviteToStrand, joinScoreStrand, openScoreStrand } from '../dist/sereus/index.js';
import { startCadron } from '../src/testing/cadron.ts';
import { startParty, startRelay, until } from '../src/testing/node-party.ts';

/** As the app does: how long to go on trying to join, and how often a screen reads again without being told to. */
const JOIN_MS = 120_000;
const READ_MS = 4000;
const ANSWER_MS = 180_000;
/** Answers all at once, then spread over this long. */
const SPREADS = [0, 20_000];
if (process.send) await person();
else await trial();

async function person() {
  let node, strandId, strand, watched;
  const viewed = async () => { const at = Date.now(); const view = await strand.feedback.view(watched); return { view, ms: Date.now() - at }; };
  let reads = [];
  const act = {
    start: async (name, relay) => { node = await startParty(name, relay, 'offline'); },
    claim: async code => { await node.claimNode(decodeNodeClaimPayload(code)); },
    found: async () => { strandId = await foundScoreStrand(node); strand = await openScoreStrand(node, strandId); },
    invite: async () => inviteToStrand(node, strandId, { uses: 100, expiresInMs: 3_600_000 }),
    join: async invitation => { strandId = await joinScoreStrand(node, invitation); strand = await openScoreStrand(node, strandId); },
    name: async name => { await strand.setPlayerName(name); },
    activity: async () => (await strand.createFeedback('Tuesday')).value,
    topic: async (id, prompt) => {
      const added = await strand.feedback.add(id, { prompt, kind: 'level', anonymous: true, oneTime: false, isOpen: true, settings: { showTotals: 'always', labels: ['Lost', 'Fine', 'Got it'] } });
      if (!added.ok) throw new Error(added.error.message);
      return added.value;
    },
    // Reads the screen's data over and over from now on, as an open screen does.
    watch: async id => {
      watched = id;
      for (;;) { const { ms } = await viewed().catch(() => ({ ms: NaN })); reads.push(ms); await new Promise(r => setTimeout(r, READ_MS)); }
    },
    reads: async () => { const taken = reads; reads = []; return taken; },
    count: async topic => (await viewed()).view?.topics.find(t => t.topic.id === topic)?.count ?? null,
    queue: async () => { const { depth, ...rest } = node.getStrand(strandId)?.database?.offline?.queueState() ?? {}; return `${depth} waiting ${JSON.stringify(rest).slice(0, 700)}`; },
    answer: async (topic, value) => {
      const at = Date.now();
      const result = await strand.feedback.answer(topic, value);
      if (!result.ok) throw new Error(result.error.message);
      const saved = Date.now() - at;
      await until(() => !node.getStrand(strandId)?.database?.offline?.queueState().depth, 'the answer to be sent', ANSWER_MS);
      return { saved, sent: Date.now() - at };
    },
  };
  process.on('message', async ({ id, what, args }) => {
    if (what === 'watch') { void act.watch(...args); process.send({ id }); return; }
    try { process.send({ id, value: await act[what](...args) }); } catch (error) { process.send({ id, error: String(error?.message ?? error) }); }
  });
}

async function trial() {
  const sizes = (process.argv[2] ?? '6,12,20,30').split(',').map(Number);
  const began = Date.now();
  const log = line => console.log(`${((Date.now() - began) / 1000).toFixed(1).padStart(6)}s  ${line}`);
  const relay = process.env.RELAY ? { addr: process.env.RELAY } : await startRelay();
  const people = [];
  const add = name => {
    const child = fork(fileURLToPath(import.meta.url), { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    const waiting = new Map();
    let next = 0;
    child.on('message', ({ id, value, error }) => { const w = waiting.get(id); waiting.delete(id); if (error) w.reject(new Error(error)); else w.resolve(value); });
    const ask = (what, ...args) => new Promise((resolve, reject) => { waiting.set(++next, { resolve, reject }); child.send({ id: next, what, args }); });
    const person = { name, child, ask };
    people.push(person);
    return person;
  };
  const seconds = ms => (ms / 1000).toFixed(1);
  const spread = list => { const s = [...list].sort((a, b) => a - b); return s.length ? `median ${seconds(s[s.length >> 1])}, slowest ${seconds(s.at(-1))} s` : 'none'; };
  const cadron = process.env.CADRON ? await startCadron(process.env.CADRON) : null;

  try {
    const teacher = add('Teacher');
    await teacher.ask('start', 'teacher', relay.addr);
    if (cadron) await teacher.ask('claim', cadron.code);
    await teacher.ask('found');
    await teacher.ask('name', 'Teacher');
    const invitation = await teacher.ask('invite');
    const activity = await teacher.ask('activity');
    await teacher.ask('watch', activity);
    for (const size of sizes) {
      const joins = [];
      const newcomers = Array.from({ length: size - people.length }, () => add(`S${people.length}`));
      await Promise.all(newcomers.map(p => p.ask('start', p.name, relay.addr)));
      for (const person of newcomers) {
        const at = Date.now();
        let tries = 0;
        let why = '';
        await Promise.race([new Promise((_, no) => setTimeout(no, JOIN_MS + 5000, new Error())), until(async () => { tries++; return person.ask('join', invitation).then(() => true, error => { why = error.message; return new Promise(r => setTimeout(r, 2500, false)); }); }, 'the join', JOIN_MS)])
          .catch(() => { throw new Error(`${person.name} could not join in ${JOIN_MS / 1000} s: ${why || 'the join never returned'}`); });
        joins.push(Date.now() - at);
        if (tries > 1 || joins.at(-1) > 10_000) log(`  ${person.name} joined in ${seconds(joins.at(-1))} s, at try ${tries}`);
        await person.ask('name', person.name);
        await person.ask('watch', activity);
      }
      log(`${size} people. Joining one at a time: ${spread(joins)}`);
      for (const spreadMs of SPREADS) {
        const topic = await teacher.ask('topic', activity, `At ${size}, over ${spreadMs} ms?`);
        const at = Date.now();
        await Promise.all(people.map(p => until(async () => await p.ask('count', topic) !== null, 'the topic', ANSWER_MS)));
        log(`  everyone sees a new topic after ${seconds(Date.now() - at)} s`);
        await Promise.all(people.map(p => p.ask('reads')));

        const students = people.slice(1);
        log(spreadMs ? `  they answer one after another, over ${spreadMs / 1000} s` : '  they all answer at once');
        const asked = Date.now();
        const answers = Promise.allSettled(students.map((p, i) => new Promise(r => setTimeout(r, spreadMs * i / students.length)).then(() => p.ask('answer', topic, i % 3))));
        const marks = [Math.ceil(students.length / 2), Math.ceil(students.length * 0.9), students.length];
        let seen = 0;
        let looked = false;
        while (marks.length && Date.now() - asked < ANSWER_MS) {
          seen = await teacher.ask('count', topic) ?? 0;
          while (marks.length && seen >= marks[0]) log(`  the teacher sees ${marks.shift()} of ${students.length} answers after ${seconds(Date.now() - asked)} s`);
          if (!looked && Date.now() - asked > 45_000) {
            looked = true;
            for (const p of students) { const q = await p.ask('queue'); if (!q.startsWith('0 ')) log(`  after 45 s ${p.name} has ${q}`); }
          }
          await new Promise(r => setTimeout(r, 200));
        }
        if (marks.length) log(`  STOPPED at ${seen} of ${students.length} answers`);
        const results = await answers;
        const done = results.filter(r => r.status === 'fulfilled').map(r => r.value);
        log(`  saved on the device: ${spread(done.map(d => d.saved))}; sent: ${spread(done.map(d => d.sent))}`);
        for (const r of new Set(results.filter(x => x.status === 'rejected').map(x => x.reason.message.slice(0, 160)))) log(`  FAILED: ${r}`);
        log(`  reading the screen: ${spread((await Promise.all(people.map(p => p.ask('reads')))).flat().filter(Number.isFinite))}`);
      }
    }
  } catch (error) {
    log(`stopped: ${error.message}`);
  } finally {
    for (const p of people) p.child.kill('SIGKILL');
    cadron?.process.kill('SIGKILL');
    process.exit(0);
  }
}
