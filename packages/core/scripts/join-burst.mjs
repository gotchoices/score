// Several parties join one closed strand at the same moment, with Sereus calls only. Each is a process of its own.
// It tells whether slow joins come from Sereus or from Score: SCHEMA=tiny is one table, SCHEMA=score is Score's.
// SEAT_RETRY_MS=<ms> caps Sereus's wait between attempts to take a place on the strand. LOGS=<folder> keeps each person's log, with DEBUG set.
// Usage: [SCHEMA=tiny|score] [GAP=<ms between joins>] node scripts/join-burst.mjs [joiners]
import { fork } from 'node:child_process';
import { openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateStrandMemberKey } from '@serfab/cadre-core';
import { startParty, startRelay } from '../src/testing/node-party.ts';
import { SCORE_SCHEMA_QSQL } from '../dist/index.js';

const LIMIT_MS = 75_000;
const TINY = 'table Note (Id text primary key, Body text not null);';
const score = process.env.SCHEMA === 'score';
const sAppConfig = {
  id: 'org.example.burst', version: '0.1.0', schemaVersion: 1, signature: '', latencyHint: 'interactive',
  schema: score ? SCORE_SCHEMA_QSQL : TINY,
};
const seconds = ms => (ms / 1000).toFixed(1).padStart(5);

if (process.send) {
  let node;
  const phases = [];
  const act = {
    start: async (name, relay) => {
      node = await startParty(name, relay);
      node.on('strand:syncing', ({ phase }) => { phases.push([phase, Date.now()]); });
    },
    found: async () => {
      const strandId = crypto.randomUUID();
      await node.foundStrand({ strandId, type: 'c', memberPrivateKey: await generateStrandMemberKey(), sAppConfig });
      const invitation = await node.createOpenInvitation(sAppConfig.id, 3_600_000);
      await node.publishFormationInvite(invitation.token, sAppConfig.id, { strandId, totalUses: 50, expiresAtMs: invitation.expiration.getTime() });
      return node.encodeInvitation(invitation);
    },
    join: async text => {
      const began = Date.now();
      const cpu = process.cpuUsage();
      let tries = 0;
      let formed;
      let why = '';
      while (!formed) {
        tries++;
        try { formed = await node.formStrand(node.decodeInvitation(text), { purpose: 'burst' }); } catch (error) {
          why = error.message;
          if (Date.now() - began > LIMIT_MS) throw error;
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
      const admitted = Date.now();
      await node.addStrand({
        strandRow: { Id: formed.strandId, Type: 'c', MemberPrivateKey: formed.memberPrivateKey ?? null, FounderOwnerKey: null, FounderPeerId: null },
        sAppConfig, founder: false,
      });
      const { user, system } = process.cpuUsage(cpu);
      const waits = phases.map(([phase, at], i) => `${phase} ${(((phases[i + 1]?.[1] ?? Date.now()) - at) / 1000).toFixed(1)}`).join(', ');
      return { waits, formed: admitted - began, opened: Date.now() - admitted, tries, why, cpu: (user + system) / 1000 };
    },
    cpu: async () => { const { user, system } = process.cpuUsage(); return (user + system) / 1000; },
  };
  process.on('message', async ({ id, what, args }) => {
    try { process.send({ id, value: await act[what](...args) }); } catch (error) { process.send({ id, error: String(error?.message ?? error) }); }
  });
} else {
  const count = Number(process.argv[2] ?? 7);
  const relay = await startRelay();
  const people = Array.from({ length: count + 1 }, (_, i) => {
    const child = fork(fileURLToPath(import.meta.url), { stdio: ['ignore', 'ignore', process.env.LOGS ? openSync(`${process.env.LOGS}/P${i}.log`, 'w') : 'ignore', 'ipc'] });
    const waiting = new Map();
    let next = 0;
    child.on('message', ({ id, value, error }) => { const w = waiting.get(id); waiting.delete(id); if (error) w.reject(new Error(error)); else w.resolve(value); });
    return { child, name: `P${i}`, ask: (what, ...args) => new Promise((resolve, reject) => { waiting.set(++next, { resolve, reject }); child.send({ id: next, what, args }); }) };
  });
  const [founder, ...joiners] = people;
  try {
    await Promise.all(people.map(p => p.ask('start', p.name, relay.addr)));
    const invitation = await founder.ask('found');
    const before = await founder.ask('cpu');
    const began = Date.now();
    console.log(`${count} joining ${process.env.GAP ? `${process.env.GAP} ms apart` : 'at once'}, ${score ? "Score's" : 'a one-table'} schema\n      admitted  opened  tries  own CPU`);
    await Promise.all(joiners.map(async (p, i) => {
      await new Promise(resolve => setTimeout(resolve, i * Number(process.env.GAP ?? 0)));
      const line = await Promise.race([
        p.ask('join', invitation).then(r => `${seconds(r.formed)} s ${seconds(r.opened)} s  ${r.tries}  ${seconds(r.cpu)} s  [${r.waits}]  ${r.why.slice(0, 90)}`, e => `FAILED ${e.message.slice(0, 160)}`),
        new Promise(resolve => setTimeout(resolve, LIMIT_MS + 15_000, 'STILL WAITING')),
      ]);
      console.log(`  ${p.name}  ${line}`);
    }));
    console.log(`all done in ${seconds(Date.now() - began)} s; the founder used ${seconds(await founder.ask('cpu') - before)} s of CPU`);
  } catch (error) { console.log(`stopped: ${error.message}`); }
  for (const p of people) p.child.kill('SIGKILL');
  process.exit(0);
}
