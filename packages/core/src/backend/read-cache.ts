/** However little a full read costs, results aren't read again without a change more often than this. */
const EXPIRE_MS = 4000;
/** At most a tenth of the time goes on reading again without a change, but it does happen this often. */
const EXPIRE_FACTOR = 10;
const EXPIRE_MAX_MS = 60_000;
const MAX_ENTRIES = 300;

interface Entry<T> { stamp: string; result: Promise<T> }

/**
 * Keeps what was read until one of its tables changes. A strand's database runs one query at a time, and on
 * an old phone each takes 0.3 s, so a save would wait behind everything the screens read again.
 * It keeps nothing until `track` names the tables whose changes will be reported to `changed`.
 */
export class ReadCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly versions = new Map<string, number>();
  private era = 0;
  private active = 0;
  private busySince = 0;
  private busyMs = 0;
  private expiredAt: number;

  constructor(private readonly now: () => number = Date.now) { this.expiredAt = now(); }

  track(tables: readonly string[]): void {
    for (const table of tables) this.versions.set(table.toLowerCase(), 0);
  }

  /** A change to a table, made here or received. */
  changed(table: string): void {
    const version = this.versions.get(table.toLowerCase());
    if (version !== undefined) this.versions.set(table.toLowerCase(), version + 1);
  }

  /**
   * For changes that nothing reported: lets everything be read again, if that is due. It is due less often
   * where reading is slow.
   */
  expire(): void {
    // What is being read now is new enough, and what it costs isn't known yet.
    if (this.active > 0) return;
    const age = this.now() - this.expiredAt;
    if (age < Math.min(EXPIRE_MAX_MS, Math.max(EXPIRE_MS, EXPIRE_FACTOR * this.busyMs))) return;
    this.era++;
    this.expiredAt = this.now();
    this.busyMs = 0;
  }

  /** The kept result of a query, or a new one. Callers share it, so they must not change it. */
  get(sql: string, params: readonly unknown[], read: () => Promise<T>): Promise<T> {
    const stamp = this.stamp(sql);
    if (stamp === null) return read();
    const key = JSON.stringify([sql, params]);
    const kept = this.entries.get(key);
    if (kept?.stamp === stamp) return kept.result;
    if (this.entries.size >= MAX_ENTRIES) this.entries.clear();
    const entry: Entry<T> = { stamp, result: this.timed(read) };
    this.entries.set(key, entry);
    entry.result.catch(() => { if (this.entries.get(key) === entry) this.entries.delete(key); });
    return entry.result;
  }

  /** Changes when any of the query's tables do. Null if one of them isn't tracked. */
  private stamp(sql: string): string | null {
    const versions = [...new Set(sql.toLowerCase().match(/\b(?:app|strand)\.\w+/g))].map(table => this.versions.get(table));
    return versions.length && !versions.includes(undefined) ? [this.era, ...versions].join('.') : null;
  }

  private async timed(read: () => Promise<T>): Promise<T> {
    if (this.active++ === 0) this.busySince = this.now();
    try { return await read(); } finally { if (--this.active === 0) this.busyMs += this.now() - this.busySince; }
  }
}
