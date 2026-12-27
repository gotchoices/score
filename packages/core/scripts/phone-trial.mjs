// The computer's side of the phone trial: apps/mobile/trial/README.md.
import { createServer } from 'node:http';
import { foundScoreStrand, inviteToStrand, openScoreStrand } from '../dist/sereus/index.js';
import { connections, startParty, startRelay, until } from '../src/testing/node-party.ts';

const [host, count = '1'] = process.argv.slice(2);
if (!host) throw new Error('Usage: node scripts/phone-trial.mjs <local address of this computer> [phones]');
const phones = Number(count);
const together = process.env.TOGETHER === '1';
const direct = process.env.DIRECT === '1';
const started = Date.now();
const log = line => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)}s  ${line}`);

const relay = await startRelay(host);
const node = await startParty('host', relay.addr);
const strandId = await foundScoreStrand(node);
const strand = await openScoreStrand(node, strandId);
await strand.setPlayerName('Host');
const invitation = await inviteToStrand(node, strandId, { uses: 20, expiresInMs: 3_600_000 });
log(`ready for ${phones} phone(s), ${direct ? 'direct connections on' : 'relay only'}, joining ${together ? 'together' : 'one at a time'}`);

let game;
let done = 0;
const waiting = new Map();
const reports = [];
const reported = (what, phone) => reports.find(r => r.what === what && r.phone === phone);

/** Lets everyone waiting at a gate through: together, or each once the one before has finished `after`. */
async function open(name, after) {
  const all = waiting.get(name);
  for (const { phone, go } of all) {
    go();
    if (after) await until(() => reported(after, phone) || done, `${phone}: ${after}`, 180_000);
  }
}
const score = async round => {
  const at = Date.now();
  const result = await strand.setScore(game, strand.memberKey, round, round);
  log(`Host           score ${round}: ${Date.now() - at} ms${result.ok ? '' : ` ${result.error.message}`}`);
};
const gates = {
  join: () => open('join', together ? undefined : 'join'),
  name: () => open('name', 'register name'),
  play: async () => {
    game = (await strand.createRegular('Trial', { win: 'high' })).value;
    await open('play');
  },
  'round 1': async () => { await score(1); await open('round 1', 'score 1'); },
  'round 2': async () => { void open('round 2'); await score(2); },
  'round 3': async () => { void open('round 3'); await score(3); },
  offline: async () => { void open('offline'); for (const round of [4, 5, 6]) await score(round); },
  'relay gone': async () => {
    log(`Host           connections: ${connections(node)}`);
    if (direct) { await relay.stop(); log('the relay is gone'); await new Promise(resolve => setTimeout(resolve, 20_000)); }
    log(`Host           connections: ${connections(node)}`);
    void open('relay gone');
    await score(7);
  },
};

// When a phone's score shows up here, against when the phone said it was saved.
void (async () => {
  const seen = new Set();
  for (;;) {
    if (game) {
      const sheet = await strand.sheet(game);
      for (const column of sheet.columns) for (const cell of column.cells) {
        const key = `${column.player.id}:${cell.round}`;
        if (cell.points === null || seen.has(key) || column.player.id === strand.memberKey) continue;
        seen.add(key);
        log(`Host           sees round ${cell.round} from ${column.player.name}`);
      }
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
})().catch(error => { log(`FAILED ${error.stack}`); process.exit(1); });

const server = createServer(async (request, response) => {
  let text = '';
  for await (const chunk of request) text += chunk;
  const { phone, name, what, ms } = JSON.parse(text);
  const reply = value => response.end(JSON.stringify(value));
  switch (request.url) {
    case '/hello': log(`${phone.padEnd(14)} hello`); return reply({ relay: relay.addr, invitation, direct });
    case '/report': reports.push({ phone, what, ms }); log(`${phone.padEnd(14)} ${what}: ${ms} ms`); return reply({});
    case '/gate': {
      const all = waiting.get(name) ?? [];
      waiting.set(name, all);
      all.push({ phone, go: () => reply({}) });
      if (all.length === phones) await gates[name]();
      return undefined;
    }
    case '/done':
      reply({});
      if (++done === phones) { log('finished'); setTimeout(() => process.exit(0), 500); }
      return undefined;
    default: response.statusCode = 404; return reply({});
  }
});
server.requestTimeout = 0;
server.listen(8790, host);
setTimeout(() => { log('gave up after 10 minutes'); process.exit(1); }, 600_000).unref();
