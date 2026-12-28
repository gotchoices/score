/** A place to keep small pieces of text on the device, such as AsyncStorage or localStorage. */
export interface TextStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

/** Names of what is stored. Changing one loses it on every installed device. */
const KEYS = { profile: 'score/profile', strands: 'score/strands', hidden: 'score/hidden', unsent: 'score/unsent', joined: 'score/joined', answerKeys: 'score/answer-keys' };

export interface KnownStrand {
  id: string;
  name: string;
  activeGame?: string | undefined;
  lastActive: string;
  /** Started here, so invitations can be made here. */
  founded?: boolean;
  /** Removed by a manager. Kept here because Sereus itself forgets such a strand. */
  removed?: boolean | undefined;
}

interface Records {
  profile: { name?: string };
  strands: KnownStrand[];
  hidden: Record<string, string[]>;
  /** The scores and answers each unsent transaction wrote, by transaction id. */
  unsent: Record<string, string[]>;
  /** Strands joined here, by the invitation's token. */
  joined: Record<string, string>;
  /** The private key made for each anonymous topic, by strand and then topic. Secret: it links this person to an answer. */
  answerKeys: Record<string, Record<string, string>>;
}

const EMPTY: Records = { profile: {}, strands: [], hidden: {}, unsent: {}, joined: {}, answerKeys: {} };

/** The app's own records on this device. Loaded once; every change is written in order. */
export class DeviceRecords {
  private values: Records = { ...EMPTY };
  private writes: Promise<void> = Promise.resolve();

  /** `secrets` keeps what must stay private, where the device has somewhere safer for it. */
  constructor(private readonly store: TextStore, private readonly secrets: TextStore = store) {}

  private storeFor(name: keyof Records): TextStore { return name === 'answerKeys' ? this.secrets : this.store; }

  /** Reads everything but the secrets. */
  async load(): Promise<void> {
    await Promise.all((Object.keys(KEYS) as (keyof Records)[]).filter(name => name !== 'answerKeys').map(name => this.read(name)));
  }

  /** Reads the secrets. Apart from the rest, since a device's secure storage can be slow, or refuse. */
  loadSecrets(): Promise<void> { return this.read('answerKeys'); }

  private async read<K extends keyof Records>(name: K): Promise<void> {
    const text = await this.storeFor(name).get(KEYS[name]);
    if (!text) return;
    try {
      const value = JSON.parse(text) as Records[K];
      if (value && typeof value === 'object' && Array.isArray(value) === Array.isArray(EMPTY[name])) this.values[name] = value;
    } catch { /* unreadable, so start again */ }
  }

  get<K extends keyof Records>(name: K): Records[K] { return this.values[name]; }

  set<K extends keyof Records>(name: K, value: Records[K]): Promise<void> {
    this.values[name] = value;
    const write = this.writes.then(() => this.storeFor(name).set(KEYS[name], JSON.stringify(value)));
    this.writes = write.catch(() => undefined);
    return write;
  }
}

export function memoryStore(): TextStore {
  const values = new Map<string, string>();
  return {
    get: async key => values.get(key) ?? null,
    set: async (key, value) => { values.set(key, value); },
  };
}
