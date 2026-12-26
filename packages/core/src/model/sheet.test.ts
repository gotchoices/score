import { describe, expect, it } from 'vitest';
import {
  ann, bob, carla, corrected, dan, finished, fridayRummy, grandpaJoe, largeGame, lateArrival, newGame, scores,
  withStandIn,
} from '../local/samples.js';
import { latestEvent, scoreHistory } from './history.js';
import { blanksToFill, buildSheet, type Column, type Sheet } from './sheet.js';
import type { Player, RegularActivity } from './types.js';

const as = (activity: RegularActivity, viewer: Player, hidden: Player[] = []): Sheet =>
  buildSheet(activity, { memberKey: viewer.keeperKey, hidden: hidden.map(p => p.id) });
const col = (sheet: Sheet, player: Player): Column => {
  const column = sheet.columns.find(c => c.player.id === player.id);
  if (!column) throw new Error(`${player.name} is not on the sheet`);
  return column;
};
const missing = (sheet: Sheet, player: Player): string[] => col(sheet, player).cells.map(c => c.missing);
const points = (sheet: Sheet, player: Player): (number | null)[] => col(sheet, player).cells.map(c => c.points);

describe('rounds', () => {
  it('offers everyone round 1 of a new game', () => {
    const sheet = as(newGame, ann);
    expect(sheet.rounds).toEqual([]);
    expect(col(sheet, ann).next).toMatchObject({ round: 1, revision: 0, canEnter: true });
    expect(col(sheet, bob).next).toBeNull();
  });

  it('opens one new round once the viewer has no blanks', () => {
    expect(col(as(fridayRummy, ann), ann).next?.round).toBe(4);
    expect(col(as(fridayRummy, bob), bob).next).toBeNull();
    expect(col(as(fridayRummy, carla), carla).next).toBeNull();
  });

  it('lets a fast player run ahead one round at a time', () => {
    const ahead = { ...newGame, entries: scores(carla, [1, 2, 3]) };
    expect(col(as(ahead, carla), carla).next?.round).toBe(4);
    expect(missing(as(ahead, carla), ann)).toEqual(['strong', 'strong', 'mild']);
  });

  it('closes a round when its only score is cleared', () => {
    const cleared = {
      ...newGame,
      entries: [
        ...scores(ann, [1, 2]), ...scores(bob, [3]),
        { playerId: 'ann', round: 2, revision: 2, points: null, at: '' },
      ],
    };
    const sheet = as(cleared, ann);
    expect(sheet.rounds).toEqual([1]);
    expect(col(sheet, ann).next).toMatchObject({ round: 2, revision: 2, edited: true });
    expect(col(sheet, ann).total).toBe(1);
  });

  it('asks nobody for a middle round that no one has a score for', () => {
    const gap = { ...newGame, entries: [...scores(ann, [1, null, 3]), ...scores(bob, [1, null, 3])] };
    expect(missing(as(gap, ann), ann)).toEqual(['none', 'none', 'none']);
    expect(col(as(gap, ann), ann).next?.round).toBe(4);
    expect(blanksToFill(as(gap, ann), 'ann')).toEqual([]);
  });
});

describe('missing scores', () => {
  it('marks the latest round mildly and earlier ones strongly', () => {
    const sheet = as(fridayRummy, ann);
    expect(missing(sheet, bob)).toEqual(['none', 'strong', 'none']);
    expect(missing(sheet, carla)).toEqual(['none', 'none', 'mild']);
    expect([ann, bob, carla].map(p => col(sheet, p).missing)).toEqual(['none', 'strong', 'mild']);
  });

  it('stops while a player is suspended, without touching score or rank', () => {
    const suspended = { ...fridayRummy, participation: [{ playerId: 'bob', suspended: true }] };
    const sheet = as(suspended, bob);
    expect(col(sheet, bob)).toMatchObject({ suspended: true, missing: 'none', total: 40, rank: 3 });
    expect(blanksToFill(sheet, 'bob').map(c => c.round)).toEqual([2]);
  });

  it('counts a cleared score as missing when others have that round', () => {
    const cleared = {
      ...fridayRummy,
      entries: [...fridayRummy.entries, { playerId: 'ann', round: 1, revision: 2, points: null, at: '' }],
    };
    expect(missing(as(cleared, bob), ann)).toEqual(['strong', 'none', 'none']);
  });

  it('leaves a removed member on the sheet, but asks nothing of them', () => {
    const removed = { ...fridayRummy, memberKeys: ['ann', 'carla'] };
    const sheet = as(removed, bob);
    expect(col(sheet, bob)).toMatchObject({ missing: 'none', total: 40, next: null });
    expect(col(sheet, bob).cells.some(c => c.canEnter)).toBe(false);
  });
});

describe('who may enter', () => {
  it('is the keeper only', () => {
    const sheet = as(withStandIn, bob);
    expect(sheet.columns.filter(c => c.mine).map(c => c.player.name)).toEqual(['Bob', 'Grandpa Joe']);
    expect(col(sheet, ann).cells.some(c => c.canEnter)).toBe(false);
  });

  it('is nobody once the activity is finished, until it is reopened', () => {
    expect(as(finished, ann).columns.some(c => c.next || c.cells.some(x => x.canEnter))).toBe(false);
    const reopened: RegularActivity = {
      ...finished,
      events: [...finished.events, { id: 'e2', seq: 2, kind: 'reopen', memberKey: 'ann', at: '' }],
    };
    expect(col(as(reopened, ann), ann).next?.round).toBe(4);
  });
});

describe('a late arrival', () => {
  it('has blanks for the rounds played, and an average to go by', () => {
    const sheet = as(lateArrival, dan);
    expect(sheet.averageTotal).toBe(64);
    expect(blanksToFill(sheet, 'dan').map(c => c.round)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(col(sheet, dan).rank).toBeNull();
  });

  it('fills only blanks, and is then ranked', () => {
    const started = { ...lateArrival, entries: [...lateArrival.entries, ...scores(dan, [64])] };
    const toFill = blanksToFill(as(started, dan), 'dan').map(c => c.round);
    expect(toFill).toEqual([2, 3, 4, 5, 6, 7]);
    const filled = { ...lateArrival, entries: [...lateArrival.entries, ...scores(dan, [64, 0, 0, 0, 0, 0, 0])] };
    expect(col(as(filled, dan), dan)).toMatchObject({ total: 64, missing: 'none', rank: 2 });
  });

  it("can't fill anyone else's blanks", () => {
    expect(blanksToFill(as(fridayRummy, ann), 'bob')).toEqual([]);
  });
});

describe('stand-ins', () => {
  it('take part only where their keeper adds them', () => {
    const notAdded = { ...newGame, players: [...newGame.players, grandpaJoe] };
    const sheet = as(notAdded, bob);
    expect(sheet.columns.map(c => c.player.name)).toEqual(['Ann', 'Bob', 'Carla']);
    expect(sheet.availableStandIns).toEqual([grandpaJoe]);
    expect(as(notAdded, ann).availableStandIns).toEqual([]);
  });

  it('are ranked and highlighted like anyone else once added', () => {
    const sheet = as(withStandIn, ann);
    expect(col(sheet, grandpaJoe)).toMatchObject({ isStandIn: true, missing: 'mild', rank: 1 });
    expect(sheet.availableStandIns).toEqual([]);
  });
});

describe('standings', () => {
  const ranks = (win: 'high' | 'low' | 'none'): (number | null)[] =>
    as({ ...finished, settings: { win } }, ann).columns.map(c => c.rank);

  it('share a rank on a tie, and the next rank is skipped', () => {
    expect(as(finished, ann).columns.map(c => c.total)).toEqual([35, 45, 35]);
    expect(ranks('low')).toEqual([1, 3, 1]);
    expect(ranks('high')).toEqual([2, 1, 2]);
    expect(ranks('none')).toEqual([null, null, null]);
  });

  it('leave out anyone without a score in a finished game', () => {
    expect(as(finished, ann).columns.map(c => c.player.name)).toEqual(['Ann', 'Bob', 'Carla']);
  });

  it('are the same whoever is hidden', () => {
    const all = as(fridayRummy, ann);
    const some = as(fridayRummy, ann, [carla]);
    expect(some.columns.map(c => c.player.name)).toEqual(['Ann', 'Bob']);
    expect(some.hidden).toEqual([carla]);
    expect(some.averageTotal).toBe(all.averageTotal);
    expect(some.columns.map(c => c.rank)).toEqual(all.columns.slice(0, 2).map(c => c.rank));
  });

  it('have no average before the first score', () => {
    expect(as(newGame, ann).averageTotal).toBeNull();
  });

  it('notice a target, even one of zero, only for players with a score', () => {
    const game = { ...newGame, settings: { win: 'high', target: 0 } as const, entries: scores(ann, [0]) };
    expect(as(game, ann).columns.map(c => c.targetReached)).toEqual([true, false, false]);
  });

  it('work for a large game with negative scores', () => {
    const sheet = as(largeGame, largeGame.players[0]!);
    expect(sheet.rounds).toHaveLength(30);
    expect(sheet.columns).toHaveLength(12);
    expect(sheet.columns.flatMap(c => c.cells).some(c => (c.points ?? 0) < 0)).toBe(true);
    expect(sheet.columns.every(c => c.missing === 'none' && c.rank !== null)).toBe(true);
  });
});

describe('versions', () => {
  it('show the current score, whatever order the rows arrive in', () => {
    const reversed = { ...corrected, entries: [...corrected.entries].reverse() };
    for (const activity of [corrected, reversed]) {
      expect(points(as(activity, ann), bob)).toEqual([15]);
      expect(col(as(activity, ann), bob).cells[0]).toMatchObject({ edited: true, revision: 2 });
    }
  });

  it('count only verifications of the current version that were not taken back', () => {
    expect(col(as(corrected, ann), bob).cells[0]?.verifiedBy).toEqual(['carla']);
    const editedAgain = {
      ...corrected,
      entries: [...corrected.entries, { playerId: 'bob', round: 1, revision: 3, points: 16, at: '' }],
    };
    expect(col(as(editedAgain, ann), bob).cells[0]?.verifiedBy).toEqual([]);
  });

  it('are all in the history, with what was said about each', () => {
    const history = scoreHistory(corrected.entries, corrected.verifications, 'bob', 1);
    expect(history.map(v => v.points)).toEqual([51, 15]);
    expect(history.map(v => v.verifications.map(x => `${x.verifierKey} ${x.confirmed}`))).toEqual([
      ['carla true'], ['ann true', 'ann false', 'carla true'],
    ]);
  });

  it('settle two finish or reopen events with the same number by id', () => {
    const event = (id: string, kind: 'finish' | 'reopen') => ({ id, seq: 1, kind, memberKey: 'ann', at: '' });
    const [a, b] = [event('a', 'finish'), event('b', 'reopen')];
    expect(latestEvent([a, b])).toBe(b);
    expect(latestEvent([b, a])).toBe(b);
  });
});
