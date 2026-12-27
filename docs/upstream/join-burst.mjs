// Several parties join one closed strand at the same moment through one relay. Needs only published packages:
//   npm i @serfab/cadre-core@3.0.2 @optimystic/db-p2p@1.35.0 libp2p@3.3.11 @libp2p/websockets@10.1.22 \
//     @libp2p/circuit-relay-v2@4.2.14 @libp2p/identify@4.1.15 @libp2p/crypto@5.1.24 @chainsafe/libp2p-noise@17.0.0 @chainsafe/libp2p-yamux@8.0.1
// Usage: [ROOMY=1] [LINK_MS=<ms>] node join-burst.mjs [joiners, 7]
//   ROOMY=1 raises libp2p's limits on new connections per host, on the relay and on every party.
//   LINK_MS declares network.linkRoundTripMs on every party.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { circuitRelayServer, circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { generateKeyPair } from '@libp2p/crypto/keys';
import { identify } from '@libp2p/identify';
import { webSockets } from '@libp2p/websockets';
import { memoryNodeStorage } from '@optimystic/db-p2p';
import { CadreNode, generateStrandMemberKey, InMemoryKeyStore } from '@serfab/cadre-core';
import { runOwnerGenesis } from '@serfab/cadre-core/edge-node';
import { createLibp2p } from 'libp2p';

const LIMIT_MS = 90_000;
const counts = process.env.ROOMY ? { inboundConnectionThreshold: 100, maxIncomingPendingConnections: 100 } : undefined;
const allowAll = { denyDialMultiaddr: () => false };
const sAppConfig = {
  id: 'org.example.burst', version: '0.1.0', schemaVersion: 1, signature: '', latencyHint: 'interactive',
  schema: 'table Note (Id text primary key, Body text not null);',
};

async function party(relay) {
  const scopes = new Map();
  const node = new CadreNode({
    privateKey: await generateKeyPair('Ed25519'),
    controlNetwork: { partyId: crypto.randomUUID(), bootstrapNodes: [] },
    nodeClass: 'device', strandFilter: { mode: 'all' }, hibernation: { enabled: false }, requireSignedSchemas: false,
    storage: { open: async scope => { if (!scopes.has(scope)) scopes.set(scope, memoryNodeStorage()); return scopes.get(scope); } },
    network: {
      transports: [webSockets(), circuitRelayTransport()], listenAddrs: [], relayAddrs: [relay], connectionGater: allowAll,
      ...(counts && { connectionCounts: counts }),
      ...(process.env.LINK_MS && { linkRoundTripMs: Number(process.env.LINK_MS) }),
    },
  });
  await node.start();
  await runOwnerGenesis(node, { keyStore: new InMemoryKeyStore(), label: 'burst' });
  while (!node.getMultiaddrs().length) await new Promise(resolve => setTimeout(resolve, 50));
  return node;
}

if (process.send) {
  let node;
  const phases = [];
  const act = {
    start: async relay => { node = await party(relay); node.on('strand:syncing', ({ phase }) => phases.push([phase, Date.now()])); },
    found: async () => {
      const strandId = crypto.randomUUID();
      await node.foundStrand({ strandId, type: 'c', memberPrivateKey: await generateStrandMemberKey(), sAppConfig });
      const invitation = await node.createOpenInvitation(sAppConfig.id, 3_600_000);
      await node.publishFormationInvite(invitation.token, sAppConfig.id, { strandId, totalUses: 50, expiresAtMs: invitation.expiration.getTime() });
      return node.encodeInvitation(invitation);
    },
    join: async text => {
      const began = Date.now();
      const refused = [];
      let formed;
      while (!formed) {
        try { formed = await node.formStrand(node.decodeInvitation(text), { purpose: 'burst' }); } catch (error) {
          refused.push(error.message);
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
      const admitted = Date.now();
      await node.addStrand({
        strandRow: { Id: formed.strandId, Type: 'c', MemberPrivateKey: formed.memberPrivateKey ?? null, FounderOwnerKey: null, FounderPeerId: null },
        sAppConfig, founder: false,
      });
      const s = ms => (ms / 1000).toFixed(1);
      const waits = phases.map(([phase, at], i) => `${phase} ${s((phases[i + 1]?.[1] ?? Date.now()) - at)}`).join(', ');
      return `admitted ${s(admitted - began)} s, opened ${s(Date.now() - admitted)} s [${waits}] ${refused.join('; ').slice(0, 120)}`;
    },
  };
  process.on('message', async ({ id, what, arg }) => {
    try { process.send({ id, value: await act[what](arg) }); } catch (error) { process.send({ id, error: String(error?.message ?? error) }); }
  });
} else {
  const relay = await createLibp2p({
    addresses: { listen: ['/ip4/127.0.0.1/tcp/0/ws'] }, transports: [webSockets()], connectionEncrypters: [noise()], streamMuxers: [yamux()],
    connectionGater: allowAll, ...(counts && { connectionManager: counts }),
    services: { identify: identify(), relay: circuitRelayServer({ reservations: { applyDefaultLimit: false } }) },
  });
  const people = Array.from({ length: Number(process.argv[2] ?? 7) + 1 }, () => {
    const child = fork(fileURLToPath(import.meta.url), { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    const waiting = new Map();
    child.on('message', ({ id, value, error }) => { const w = waiting.get(id); if (error) w.reject(new Error(error)); else w.resolve(value); });
    return { child, ask: (what, arg) => new Promise((resolve, reject) => { const id = waiting.size; waiting.set(id, { resolve, reject }); child.send({ id, what, arg }); }) };
  });
  await Promise.all(people.map(p => p.ask('start', String(relay.getMultiaddrs()[0]))));
  const invitation = await people[0].ask('found');
  const began = Date.now();
  await Promise.all(people.slice(1).map(async (p, i) => {
    const late = new Promise(resolve => setTimeout(resolve, LIMIT_MS, `not joined after ${LIMIT_MS / 1000} s`));
    console.log(`joiner ${i + 1}: ${await Promise.race([p.ask('join', invitation).catch(error => `failed: ${error.message}`), late])}`);
  }));
  console.log(`all done in ${((Date.now() - began) / 1000).toFixed(1)} s`);
  for (const p of people) p.child.kill('SIGKILL');
  process.exit(0);
}
