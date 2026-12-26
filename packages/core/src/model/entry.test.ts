import { expect, it } from 'vitest';
import { samples } from '../local/index.js';
import { displayOrder, followingEntry, nextEntry, roundsToShow } from './entry.js';
import { buildSheet } from './sheet.js';

it('offers the oldest blank, then the stand-in of the same round', () => {
  const sheet = buildSheet(samples.withStandIn, { memberKey: 'bob' });
  expect(displayOrder(sheet).map(c => c.player.name)).toEqual(['Bob', 'Grandpa Joe', 'Ann']);
  expect(nextEntry(sheet)).toMatchObject({ column: { player: { name: 'Grandpa Joe' } }, cell: { round: 2 } });
  expect(roundsToShow(sheet)).toEqual([1, 2, 3]);
  expect(followingEntry(sheet, 'bob', 2)?.player.name).toBe('Grandpa Joe');
  expect(followingEntry(sheet, 'bob', 3)).toBeNull();
  expect(nextEntry(buildSheet(samples.withStandIn, { memberKey: 'nobody' }))).toBeNull();
});
