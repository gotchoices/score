import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface Cadron {
  /** What an owner's app scans to claim it. */
  code: string;
  /** Its folder, which holds its log. */
  dir: string;
  process: ChildProcess;
}

const freePort = (): Promise<number> => new Promise((resolve, reject) => {
  const server = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
    const { port } = server.address() as { port: number };
    server.close(() => resolve(port));
  });
});

/**
 * An always-on machine, waiting to be claimed: Sereus's own `cadre` program, with its data in a
 * temporary folder. `cli` is the path of `cadre.js`; `host` is the address by which parties reach it.
 */
export async function startCadron(cli: string, host = '127.0.0.1'): Promise<Cadron> {
  const dir = mkdtempSync(join(tmpdir(), 'score-cadron-'));
  const cadre = (...args: string[]) => execFileSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  cadre('init');
  const [tcp, ws, health, metrics] = [await freePort(), await freePort(), await freePort(), await freePort()];
  const config = join(dir, 'cadre.yaml');
  writeFileSync(config, readFileSync(config, 'utf8').replace('/tcp/4001', `/tcp/${tcp}`).replace('/tcp/4002/', `/tcp/${ws}/`));
  const log = openSync(join(dir, 'cadron.log'), 'a');
  const child = spawn(process.execPath, [cli, 'start', '--health-port', String(health), '--metrics-port', String(metrics)], { cwd: dir, stdio: ['ignore', log, log] });
  for (let tries = 0; ; tries++) {
    await new Promise(resolve => setTimeout(resolve, 500));
    try {
      const code = cadre('code', '--health-port', String(health), '--addr', `/ip4/${host}/tcp/${ws}/ws`).trim();
      if (code) return { code, dir, process: child };
    } catch (error) {
      if (tries > 40 || child.exitCode !== null) { child.kill(); throw new Error(`The cadron did not start: see ${dir}/cadron.log`, { cause: error }); }
    }
  }
}
