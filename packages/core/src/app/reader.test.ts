import { describe, expect, it } from 'vitest';
import { createReader } from './reader.js';

/** A read that finishes when told to. */
function manual() {
  const ends: (() => void)[] = [];
  return { reader: createReader(() => new Promise<void>(resolve => { ends.push(resolve); })), ends };
}
const settle = () => new Promise(resolve => setTimeout(resolve));

describe('createReader', () => {
  it('reads one at a time, and once more for everything asked during a read', async () => {
    const { reader, ends } = manual();
    void reader(); void reader(); void reader();
    expect(ends.length).toBe(1);
    ends[0]!(); await settle();
    expect(ends.length).toBe(2);
    ends[1]!(); await settle();
    expect(ends.length).toBe(2);
  });

  it('resolves after its own read, even if others keep asking', async () => {
    const { reader, ends } = manual();
    void reader();
    let done = false;
    void reader().then(() => { done = true; });
    ends[0]!(); await settle();
    void reader();
    expect(done).toBe(false);
    ends[1]!(); await settle();
    expect(done).toBe(true);
    expect(ends.length).toBe(3);
  });

  it('goes on after a read that failed', async () => {
    let times = 0;
    const reader = createReader(async () => { if (++times === 1) throw new Error('no'); });
    const first = reader();
    const second = reader();
    await expect(first).rejects.toThrow('no');
    await second;
    await reader();
    expect(times).toBe(3);
  });
});
