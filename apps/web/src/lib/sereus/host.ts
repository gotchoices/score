import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { webRTC, webRTCDirect } from '@libp2p/webrtc';
import { webSockets } from '@libp2p/websockets';
import { multiaddr } from '@multiformats/multiaddr';
import { newId } from '@score/core';
import { createLiveModel, forScore, type NodeHost } from '@score/core/sereus';
import { edgeNodeHost } from '@serfab/cadre-client/sereus';
import { resolveStunServers } from '@serfab/cadre-core';
import { createEdgeNode, DEFAULT_EDGE_NODE_NAMES, type EdgeNodeOptions } from '@serfab/cadre-core/edge-node';
import { browserKeyStore, browserNodeLocalKv, browserTextStore } from './node-local';
import { closeStores, deleteStore, openJournal, openNodeStorage } from './storage';

const RELAY_ID = '12D3KooWMD7E7UH4rkCqiFE69n7FNqrKo1Xx3yDUU8JvwtaH39bD';
/**
 * A page served over https can't open the plain address, which is for development. The other one needs
 * no certificate authority: it carries the hash of the relay's own certificate. It changes if the relay
 * moves to another IP address or loses its data folder.
 */
const DEFAULT_RELAY = import.meta.env.VITE_RELAY_ADDR || (location.protocol === 'https:'
  ? `/ip4/143.198.111.39/udp/4011/webrtc-direct/certhash/uEiAgVrrlBcWn_srd6mtz3CjoUXvVTX46x4f5Z1Hz-KUF5w/p2p/${RELAY_ID}`
  : `/dns4/relay.sereus.org/tcp/4011/ws/p2p/${RELAY_ID}`);
const RELAY_CHECK_MS = 10_000;

const nodeLocal = browserNodeLocalKv();
const edge = createEdgeNode({
  keyStore: browserKeyStore(),
  storage: {
    id: 'score-web',
    nodeStorage: scope => openNodeStorage(scope),
    offlineJournal: scope => openJournal(scope),
    destroyScope: scope => deleteStore(scope),
    nodeLocal: () => nodeLocal,
    close: () => closeStores(),
  },
  transports: relays => [
    webSockets(), circuitRelayTransport(),
    webRTC({ rtcConfiguration: { iceServers: resolveStunServers([...relays], undefined) } }), webRTCDirect(),
  ],
  // No `listenAddrs`: as on the phones, nobody connects here directly, because that was not reliable (docs/Sereus.md).
  allowPrivateDial: true,
  dataVersion: '1',
  configure: forScore,
});

const restarted = new Set<() => void>();
let relays: string[] = [DEFAULT_RELAY];
let starting: Promise<void> | null = null;

const host: NodeHost = {
  cadre: edgeNodeHost(edge),
  get node() { return edge.node; },
  start() {
    if (edge.node?.isRunning) return Promise.resolve();
    starting ??= (async () => {
      const saved = await edge.loadSavedStart();
      // Starting afresh over a record that can't be read would lose the person's place for good.
      if (!saved && await nodeLocal.get(DEFAULT_EDGE_NODE_NAMES.savedStartKey)) throw new Error("This browser's saved data could not be read");
      const options: EdgeNodeOptions = {
        ...(saved?.options ?? { partyId: newId(), bootstrapAddrs: [], relayAddrs: relays, origin: 'founded', ownerKeyLabel: 'browser' }),
        // A score is saved here first and sent in the background, so entering one never waits.
        strandOfflineMode: 'offline',
      };
      relays = [...options.relayAddrs];
      await edge.start(options);
    })().finally(() => { starting = null; });
    return starting;
  },
  on: (event, handler) => edge.on(event, handler),
  onRestarted(handler) {
    restarted.add(handler);
    return () => { restarted.delete(handler); };
  },
  relays: () => relays,
  async setRelays(addresses) {
    if (!edge.options) throw new Error('Sereus is not running');
    await edge.restart({ ...edge.options, relayAddrs: addresses });
    relays = addresses;
    for (const handler of restarted) handler();
  },
  async checkRelay(address) {
    const node = edge.node?.getControlNode();
    if (!node) throw new Error('Sereus is not running');
    await node.dial(multiaddr(address), { signal: AbortSignal.timeout(RELAY_CHECK_MS) });
  },
};

// A browser may freeze a tab that is out of sight.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') for (const handler of restarted) handler();
});

export const createBrowserModel = () => createLiveModel(host, browserTextStore, DEFAULT_RELAY);
export const stopBrowserNode = (): Promise<void> => edge.stop();
