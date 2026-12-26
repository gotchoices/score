import { multiaddr } from '@multiformats/multiaddr';
import { LevelDB, LevelDBWriteBatch } from '@optimystic/rn-leveldb';
import { newId } from '@score/core';
import { type NodeHost, SCORE_SAPP_ID } from '@score/core/sereus';
import { edgeNodeHost } from '@serfab/cadre-client/sereus';
import { createBackgroundRunner, phoneNodeLifecycle } from '@serfab/cadre-rn/lifecycle';
import { buildNoiseCrypto, DEFAULT_NOISE_CRYPTO_MODE } from '@serfab/cadre-rn/noise-crypto';
import { createPhoneNode, type PhoneNodeOptions } from '@serfab/cadre-rn/phone-node';
import { AppState } from 'react-native';
import { secureStore } from './keychain';

/** The Sereus project's public relay. */
export const DEFAULT_RELAY =
  '/dns4/relay.sereus.org/tcp/4011/ws/p2p/12D3KooWMD7E7UH4rkCqiFE69n7FNqrKo1Xx3yDUU8JvwtaH39bD';
const RELAY_CHECK_MS = 10_000;

const phone = createPhoneNode({
  secureStore,
  leveldb: {
    openFn: (name, create, errorIfExists) => new LevelDB(name, create, errorIfExists),
    WriteBatch: LevelDBWriteBatch,
    destroy: name => LevelDB.destroyDB(name),
  },
  // Renaming any of these loses the data on every installed phone.
  names: { storagePrefix: 'score-', nodeLocalDb: 'score-node', nodeLocalKvPrefix: 'node/' },
  dataVersion: '1',
  noiseCrypto: { build: buildNoiseCrypto, defaultMode: DEFAULT_NOISE_CRYPTO_MODE },
  configure: config => ({
    ...config,
    strandFilter: { mode: 'sAppId', sAppId: SCORE_SAPP_ID },
    // Score's schema isn't signed yet, and Sereus would refuse it.
    requireSignedSchemas: false,
  }),
});

const restarted = new Set<() => void>();
const runner = createBackgroundRunner({ ...phoneNodeLifecycle(phone), appState: AppState });
runner.onStateChange(state => {
  if (state === 'foreground' && !runner.resuming) for (const handler of restarted) handler();
});

let relays: string[] = [DEFAULT_RELAY];
let starting: Promise<void> | null = null;

export const phoneHost: NodeHost = {
  cadre: edgeNodeHost(phone),
  get node() { return phone.node; },
  start() {
    if (phone.node?.isRunning) return Promise.resolve();
    starting ??= (async () => {
      const saved = await phone.loadSavedStart();
      const options: PhoneNodeOptions = {
        ...(saved?.options ?? { partyId: newId(), bootstrapAddrs: [], relayAddrs: relays }),
        // A score is saved here first and sent in the background, so entering one never waits.
        strandOfflineMode: 'offline',
      };
      relays = options.relayAddrs;
      await phone.start(options);
      runner.start();
    })().finally(() => { starting = null; });
    return starting;
  },
  on: (event, handler) => phone.on(event, handler),
  onRestarted(handler) {
    restarted.add(handler);
    return () => { restarted.delete(handler); };
  },
  relays: () => relays,
  async setRelays(addresses) {
    if (!phone.options) throw new Error('Sereus is not running');
    // Sereus gives a relay to a node when it is built, so the node is built again.
    await phone.restart({ ...phone.options, relayAddrs: addresses });
    relays = addresses;
    for (const handler of restarted) handler();
  },
  async checkRelay(address) {
    const node = phone.node?.getControlNode();
    if (!node) throw new Error('Sereus is not running');
    await node.dial(multiaddr(address), { signal: AbortSignal.timeout(RELAY_CHECK_MS) });
  },
};
