import type { CadreHost } from '@serfab/cadre-client/sereus';
import type { CadreNode, CadreNodeEvents } from '@serfab/cadre-core';

/** What an app supplies: its Sereus node, which outlives restarts, and its relay setting. */
export interface NodeHost {
  readonly node: CadreNode | null;
  /** The same node, as Sereus's cadre library sees it. */
  readonly cadre: CadreHost;
  /** Starts the node if it isn't running, saving changes on the device before they are sent. */
  start(): Promise<void>;
  /** Subscribes for the life of the app, whichever node is running. */
  on<K extends keyof CadreNodeEvents>(event: K, handler: (data: CadreNodeEvents[K]) => void): () => void;
  /** After the node was replaced or came back from the background. */
  onRestarted(handler: () => void): () => void;
  relays(): readonly string[];
  setRelays(addresses: string[]): Promise<void>;
  /** Rejects if nothing answers at the address. */
  checkRelay(address: string): Promise<void>;
}
