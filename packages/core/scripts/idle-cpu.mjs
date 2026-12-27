// How much a strand costs while nobody does anything. Prints CPU use, as a share of one core for each person.
// Usage: node scripts/idle-cpu.mjs [people, 3] [seconds, 15]     PROF=<file> saves a CPU profile of the idle time.
import { Session } from 'node:inspector/promises';
import { writeFileSync } from 'node:fs';
import { foundScoreStrand, inviteToStrand, joinScoreStrand, openScoreStrand } from '../dist/sereus/index.js';
import { startParty, startRelay } from '../src/testing/node-party.ts';
const people = Number(process.argv[2] ?? 3), seconds = Number(process.argv[3] ?? 15);
const pause = ms => new Promise(r => setTimeout(r, ms));
const measure = async what => {
  const cpu = process.cpuUsage(), at = Date.now(); await pause(seconds * 1000);
  const { user, system } = process.cpuUsage(cpu);
  console.log(`${what}: ${((user + system) / 10 / (Date.now() - at) / people).toFixed(1)}% of a core each`);
};
const relay = await startRelay();
const nodes = await Promise.all(Array.from({ length: people }, (_, i) => startParty(`p${i}`, relay.addr, 'offline')));
await measure('no strand');
const id = await foundScoreStrand(nodes[0]);
const invitation = await inviteToStrand(nodes[0], id, { uses: 20, expiresInMs: 3_600_000 });
for (const n of nodes.slice(1)) await joinScoreStrand(n, invitation);
const strands = await Promise.all(nodes.map(n => openScoreStrand(n, id)));
for (const [i, s] of strands.entries()) await s.setPlayerName(`P${i}`);
await pause(3000);
const session = new Session(); session.connect();
if (process.env.PROF) { await session.post('Profiler.enable'); await session.post('Profiler.start'); }
await measure('in a strand, idle');
if (process.env.PROF) writeFileSync(process.env.PROF, JSON.stringify((await session.post('Profiler.stop')).profile));
process.exit(0);
