import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { generateKeyPair } from '@libp2p/crypto/keys';
import { webRTC } from '@libp2p/webrtc';
import { webSockets } from '@libp2p/websockets';
import type { NodeStorage } from '@optimystic/db-p2p';
import { levelDbNodeStorage, openOptimysticRNDb } from '@optimystic/db-p2p-storage-rn';
import { LevelDB, LevelDBWriteBatch } from '@optimystic/rn-leveldb';
import { CadreNode, type CadreNodeConfig, InMemoryKeyStore, resolveStunServers } from '@serfab/cadre-core';
import { runOwnerGenesis, webrtcListenAddrs } from '@serfab/cadre-core/edge-node';
import { buildNoiseCrypto, DEFAULT_NOISE_CRYPTO_MODE } from '@serfab/cadre-rn/noise-crypto';

/** A new party on this phone, over its own databases. Its keys are not kept. */
export async function startTrialNode(relayAddr: string, direct: boolean): Promise<CadreNode> {
  const run = `trial-${Date.now().toString(36)}`;
  const scopes = new Map<string, NodeStorage>();
  const storageFor = (scope: string): NodeStorage => {
    let storage = scopes.get(scope);
    if (!storage) {
      storage = levelDbNodeStorage(openOptimysticRNDb({
        openFn: (name: string, create: boolean, errorIfExists: boolean) => new LevelDB(name, create, errorIfExists),
        WriteBatch: LevelDBWriteBatch,
        name: `${run}-${scope}`,
      } as never));
      scopes.set(scope, storage);
    }
    return storage;
  };
  const node = new CadreNode({
    privateKey: await generateKeyPair('Ed25519'),
    controlNetwork: { partyId: run, bootstrapNodes: [] },
    nodeClass: 'device',
    strandFilter: { mode: 'all' },
    storage: { open: async (scope: string) => storageFor(scope) },
    network: {
      transports: [
        webSockets(), circuitRelayTransport(),
        ...(direct ? [webRTC({ rtcConfiguration: { iceServers: resolveStunServers([relayAddr]) } })] : []),
      ],
      listenAddrs: direct ? webrtcListenAddrs([relayAddr]) : [],
      relayAddrs: [relayAddr],
      noiseCrypto: buildNoiseCrypto(DEFAULT_NOISE_CRYPTO_MODE),
      requireRelay: false,
      connectionGater: { denyDialMultiaddr: () => false },
    },
    hibernation: { enabled: false },
    requireSignedSchemas: false,
    strandReactivity: { enabled: false },
    strandOffline: { journal: (scope: string) => storageFor(scope).kv, initialMode: 'online' },
  } as unknown as CadreNodeConfig);
  await node.start();
  const genesis = await runOwnerGenesis(node, { keyStore: new InMemoryKeyStore(), label: run });
  if (genesis !== 'enrolled') throw new Error(`Owner genesis did not enrol (${String(genesis)})`);
  return node;
}

/** How many strand connections are direct, and how many go through the relay. */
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
