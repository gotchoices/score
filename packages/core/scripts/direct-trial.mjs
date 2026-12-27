// Do people on one network go direct, and can they carry on once the relay is gone? Node only.
// Usage: node scripts/direct-trial.mjs [people, 3]
import { foundScoreStrand, inviteToStrand, joinScoreStrand, openScoreStrand } from '../dist/sereus/index.js';
import { connections, startParty, startRelay, until } from '../src/testing/node-party.ts';

const people = Number(process.argv[2] ?? 3);
const started = Date.now();
const log = line => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)}s  ${line}`);
const relay = await startRelay();
const nodes = await Promise.all(Array.from({ length: people }, (_, i) => startParty(`p${i}`, relay.addr, 'online', true)));
const strandId = await foundScoreStrand(nodes[0]);
const invitation = await inviteToStrand(nodes[0], strandId, { uses: 20, expiresInMs: 3_600_000 });
for (const node of nodes.slice(1)) await joinScoreStrand(node, invitation);
const strands = await Promise.all(nodes.map(node => openScoreStrand(node, strandId)));
for (const [i, strand] of strands.entries()) await strand.setPlayerName(`P${i}`);
const show = () => nodes.forEach((node, i) => log(`P${i}: ${connections(node)}`));
const game = (await strands[0].createRegular('Trial', { win: 'high' })).value;
const round = async n => {
  for (const [i, strand] of strands.entries()) {
    const at = Date.now();
    const result = await strand.setScore(game, strand.memberKey, n, n).catch(error => ({ ok: false, error }));
    log(`P${i} score ${n}: ${Date.now() - at} ms${result.ok ? '' : ` REFUSED ${result.error.message}`}`);
  }
  const ms = await until(async () => (await Promise.all(strands.map(s => s.sheet(game))))
    .every(sheet => sheet.columns.length === people && sheet.columns.every(c => c.cells.some(cell => cell.round === n && cell.points !== null))), `round ${n} everywhere`);
  log(`everyone sees round ${n} after another ${ms} ms`);
};
await round(1);
await new Promise(resolve => setTimeout(resolve, 5000));
show();
await round(2);
await relay.stop();
log('the relay is gone');
await new Promise(resolve => setTimeout(resolve, 3000));
show();
await round(3);
await new Promise(resolve => setTimeout(resolve, 45_000));
show();
await round(4);
log('finished');
process.exit(0);
