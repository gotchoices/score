// A relay on this computer, always with the same address, for the web app's browser tests.
// Usage: node scripts/relay.mjs [port]
import { startRelay } from '../src/testing/node-party.ts';

const { addr } = await startRelay('127.0.0.1', Number(process.argv[2] ?? 4197), new Uint8Array(32).fill(7));
console.log(addr);
