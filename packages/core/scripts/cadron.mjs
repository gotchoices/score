// Runs a temporary cadron on this computer, for trials with phones on the same network, and prints its code.
// Usage: CADRON=<path of Sereus's cadre.js> node scripts/cadron.mjs <this computer's address>
import { startCadron } from '../src/testing/cadron.ts';

const cadron = await startCadron(process.env.CADRON, process.argv[2]);
console.log(`${cadron.dir}\n${cadron.code}`);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { cadron.process.kill(); process.exit(0); });
