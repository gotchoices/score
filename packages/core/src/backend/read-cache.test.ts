import { describe, expect, it } from 'vitest';
import { ReadCache } from './read-cache.js';

const ANSWERS = 'select Value from App.Answer where TopicId = ?';
const JOINED = 'select 1 from App.Answer A join App.Topic T on T.Id = A.TopicId';

function setup() {
  let at = 0;
  let reads = 0;
  const cache = new ReadCache<number>(() => at);
  cache.track(['App.Answer', 'App.Topic']);
  return { cache, pass: (ms: number) => { at += ms; }, read: async () => ++reads, slow: async () => { at += 1000; return ++reads; } };
}

describe('the read cache', () => {
  it('reads again only after one of the query’s tables changes', async () => {
    const { cache, read } = setup();
    expect(await cache.get(ANSWERS, ['a'], read)).toBe(1);
    expect(await cache.get(ANSWERS, ['a'], read)).toBe(1);
    expect(await cache.get(ANSWERS, ['b'], read)).toBe(2);
    cache.changed('App.Topic');
    expect(await cache.get(ANSWERS, ['a'], read)).toBe(1);
    expect(await cache.get(JOINED, [], read)).toBe(3);
    cache.changed('App.Answer');
    expect(await cache.get(ANSWERS, ['a'], read)).toBe(4);
    expect(await cache.get(JOINED, [], read)).toBe(5);
  });

  it('does not keep a read that a change overtook', async () => {
    const { cache, read } = setup();
    let finish = (_: number): void => undefined;
    const first = cache.get(ANSWERS, [], () => new Promise(resolve => { finish = resolve; }));
    expect(cache.get(ANSWERS, [], read)).toBe(first);
    cache.changed('App.Answer');
    expect(await cache.get(ANSWERS, [], read)).toBe(1);
    finish(99);
    expect(await first).toBe(99);
    expect(await cache.get(ANSWERS, [], read)).toBe(1);
  });

  it('keeps nothing for a table whose changes are not reported, or for a read that failed', async () => {
    const { cache, read } = setup();
    expect(await cache.get('select Key from Strand.Member', [], read)).toBe(1);
    expect(await cache.get('select Key from Strand.Member', [], read)).toBe(2);
    await expect(cache.get(ANSWERS, [], async () => { throw new Error('gone'); })).rejects.toThrow('gone');
    expect(await cache.get(ANSWERS, [], read)).toBe(3);
  });

  it('does not expire while a read is under way', async () => {
    const { cache, pass, read } = setup();
    let finish = (_: number): void => undefined;
    const first = cache.get(ANSWERS, [], () => new Promise(resolve => { finish = resolve; }));
    pass(5000); cache.expire();
    expect(cache.get(ANSWERS, [], read)).toBe(first);
    finish(7);
    await first;
    pass(1000); cache.expire();
    expect(await cache.get(ANSWERS, [], read)).toBe(7);
  });

  it('expires in time, but less often where reading is slow', async () => {
    const { cache, pass, read, slow } = setup();
    await cache.get(ANSWERS, [], read);
    pass(3000); cache.expire();
    expect(await cache.get(ANSWERS, [], read)).toBe(1);
    pass(2000); cache.expire();
    expect(await cache.get(ANSWERS, [], slow)).toBe(2);
    pass(5000); cache.expire();
    expect(await cache.get(ANSWERS, [], read)).toBe(2);
    pass(6000); cache.expire();
    expect(await cache.get(ANSWERS, [], read)).toBe(3);
  });
});
