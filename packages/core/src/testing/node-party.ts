import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { circuitRelayServer, circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { generateKeyPair, generateKeyPairFromSeed } from '@libp2p/crypto/keys';
import { identify } from '@libp2p/identify';
import { webSockets } from '@libp2p/websockets';
import { memoryNodeStorage, type OpenNodeStorage } from '@optimystic/db-p2p';
import { FileKVStore } from '@optimystic/db-p2p-storage-fs';
import type { NodeHost } from '../sereus/node-host.js';
import { CadreNode, InMemoryKeyStore, resolveStunServers } from '@serfab/cadre-core';
import { runOwnerGenesis, webrtcListenAddrs } from '@serfab/cadre-core/edge-node';
import { webRTC } from '@libp2p/webrtc';
import { createLibp2p } from 'libp2p';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Limits on new connections, which libp2p counts per host. Everybody behind one relay or router is one host. */
const roomy = { inboundConnectionThreshold: 100, maxIncomingPendingConnections: 100 };
const roomyFor = (who: 'relay' | 'people'): boolean => (process.env['ROOMY'] ?? '').includes(who);

/**
 * A circuit relay in this process, over WebSockets. `host` is the address of this computer that parties
 * use. With a `seed`, the relay has the same identity every time.
 */
export async function startRelay(host = '127.0.0.1', port = 0, seed?: Uint8Array): Promise<{ addr: string; stop(): Promise<void> }> {
  const relay = await createLibp2p({
    ...(seed && { privateKey: await generateKeyPairFromSeed('Ed25519', seed) }),
    addresses: { listen: [`/ip4/${host}/tcp/${port}/ws`] },
    transports: [webSockets()],
    connectionEncrypters: [noise()],
    streamMuxers: [yamux()],
    ...(roomyFor('relay') ? { connectionManager: roomy } : {}),
    connectionGater: { denyDialMultiaddr: () => false },
    services: {
      identify: identify(),
      relay: circuitRelayServer({ reservations: { applyDefaultLimit: false, maxReservations: 1000 } }),
    },
  });
  const addr = relay.getMultiaddrs().map(String).find(a => a.includes('/ws'));
  if (!addr) throw new Error('The relay has no WebSocket address');
  return { addr, stop: async () => { await relay.stop(); } };
}

/**
 * A person's device: its own party, memory storage, and no way to be reached but the relay, like a
 * phone. With `direct` it also opens direct connections once the relay has introduced it.
 * Without a relay nobody can reach it. It can queue writes on its own disk; `node.setStrandOfflineMode` turns that on for a strand.
 */
export async function startParty(
  tag: string, relayAddr: string | null, mode: 'online' | 'offline' = 'online', direct = process.env['DIRECT'] === '1',
): Promise<CadreNode> {
  const scopes = new Map<string, OpenNodeStorage>();
  const journals = new Map<string, FileKVStore>();
  const journalRoot = mkdtempSync(join(tmpdir(), `score-${tag}-`));
  const relayAddrs = relayAddr ? [relayAddr] : [];
  const node = new CadreNode({
    privateKey: await generateKeyPair('Ed25519'),
    controlNetwork: { partyId: `${tag}-${globalThis.crypto.randomUUID()}`, bootstrapNodes: [] },
    nodeClass: 'device',
    strandFilter: { mode: 'all' },
    storage: {
      open: async (scope: string) => {
        let storage = scopes.get(scope);
        if (!storage) scopes.set(scope, (storage = memoryNodeStorage()));
        return storage;
      },
    },
    network: {
      transports: [
        webSockets(), circuitRelayTransport(),
        ...(direct ? [webRTC({ rtcConfiguration: { iceServers: resolveStunServers(relayAddrs) } })] : []),
      ] as never,
      listenAddrs: direct ? webrtcListenAddrs(relayAddrs) : [],
      relayAddrs,
      requireRelay: false,
      ...(process.env['LINK_MS'] ? { linkRoundTripMs: Number(process.env['LINK_MS']) } : {}),
      ...(roomyFor('people') ? { connectionCounts: roomy } : {}),
      ...(process.env['COHORT_MS'] ? { cohortQueryTimeoutMs: Number(process.env['COHORT_MS']) } : {}),
      connectionGater: { denyDialMultiaddr: () => false },
    },
    hibernation: { enabled: false },
    requireSignedSchemas: false,
    // Caps how long a newcomer waits before trying again to take its place on a strand; 30 s by default.
    ...(process.env['SEAT_RETRY_MS'] ? { strandMembershipReconciliation: { pollIntervalMs: Number(process.env['SEAT_RETRY_MS']) } } : {}),
    strandReactivity: { enabled: process.env['REACTIVITY'] === '1' },
    strandOffline: {
      journal: (scope: string) => {
        let journal = journals.get(scope);
        if (!journal) journals.set(scope, (journal = new FileKVStore(join(journalRoot, scope))));
        return journal;
      },
      initialMode: mode,
    },
  });
  await node.start();
  const genesis = await runOwnerGenesis(node, { keyStore: new InMemoryKeyStore(), label: tag });
  if (genesis !== 'enrolled') throw new Error(`${tag}: owner genesis did not enrol (${String(genesis)})`);
  if (relayAddr) await until(() => node.getMultiaddrs().length > 0, `${tag} to be reachable`);
  return node;
}

/** How many of a node's strand connections are direct, and how many go through the relay. */
export function connections(node: CadreNode): string {
  const kinds = { direct: 0, relayed: 0 };
  for (const strand of node.getStrands().values()) {
    for (const { remoteAddr } of (strand as unknown as { libp2pNode?: { getConnections(): { remoteAddr: object }[] } }).libp2pNode?.getConnections() ?? []) {
      const addr = String(remoteAddr);
      // A direct connection that the relay introduced names the relay too.
      if (addr.includes('/webrtc')) kinds.direct++;
      else if (addr.includes('/p2p-circuit')) kinds.relayed++;
    }
  }
  return `${kinds.direct} direct, ${kinds.relayed} relayed`;
}

/** What an app supplies to the model, over a node that is already running. */
export function hostOf(node: CadreNode, relayAddr: string | null): NodeHost {
  const on: NodeHost['on'] = (event, handler) => {
    const target = node as unknown as Record<'on' | 'off', (e: string, h: unknown) => void>;
    target.on(event, handler);
    return () => target.off(event, handler);
  };
  const relays = relayAddr ? [relayAddr] : [];
  return {
    node, on,
    cadre: {
      node: {
        node, on,
        getRelayAddrs: async () => relays,
        applyRelays: async () => undefined,
        partyId: () => null,
        ownerEnrolled: () => true,
        relayStatus: () => node.getRelayReservationState().status,
        onReachabilityChange: () => () => undefined,
      },
    },
    start: async () => undefined,
    onRestarted: () => () => undefined,
    relays: () => relays,
    setRelays: async () => undefined,
    checkRelay: async () => undefined,
  };
}

/** Polls until `check` holds, and returns how long that took in ms. */
export async function until(check: () => boolean | Promise<boolean>, what: string, ms = 45_000): Promise<number> {
  const started = Date.now();
  while (Date.now() - started < ms) {
    if (await check()) return Date.now() - started;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out after ${ms} ms waiting for ${what}`);
}
