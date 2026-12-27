import type { ActivityEvent, Player, RegularActivity, ScoreEntry } from '../model/types.js';

/**
 * Sample games, following the stories in design/stories/mobile. Keys are readable names here.
 * `openSample` (index.ts) gives each person a real key and writes the game to a local database.
 */

const member = (key: string, name: string): Player => ({ id: key, keeperKey: key, name });
export const ann = member('ann', 'Ann');
export const bob = member('bob', 'Bob');
export const carla = member('carla', 'Carla');
export const dan = member('dan', 'Dan');
export const grandpaJoe: Player = { id: 'stand-in-joe', keeperKey: 'bob', name: 'Grandpa Joe' };

/** Story 13. Sam is the first student. */
export const teacher = member('rivera', 'Ms. Rivera');
const STUDENTS = ['Sam', 'Ana', 'Ben', 'Chloe', 'Diego', 'Ella', 'Finn', 'Grace'];
export const classOf = (size: number): Player[] =>
  Array.from({ length: size }, (_, i) => member(STUDENTS[i]?.toLowerCase() ?? `student-${i + 1}`, STUDENTS[i] ?? `Student ${i + 1}`));

const START = Date.UTC(2026, 11, 25, 19, 0);
const minutesIn = (minutes: number): string => new Date(START + minutes * 60_000).toISOString();

/** First versions of a player's scores, from round 1. Null leaves a blank. */
export function scores(player: Player, points: readonly (number | null)[]): ScoreEntry[] {
  return points.flatMap((p, i) =>
    p === null ? [] : [{ playerId: player.id, round: i + 1, revision: 1, points: p, at: minutesIn((i + 1) * 10) }]);
}

const game = (players: Player[], entries: ScoreEntry[], more: Partial<RegularActivity> = {}): RegularActivity => ({
  settings: { win: 'low' },
  memberKeys: players.filter(p => p.id === p.keeperKey).map(p => p.id),
  players,
  participation: [],
  entries,
  verifications: [],
  proofs: [],
  events: [],
  ...more,
});

const finish: ActivityEvent = { id: 'event-1', seq: 1, kind: 'finish', memberKey: 'bob', at: minutesIn(200) };

/** A new game with no scores. */
export const newGame = game([ann, bob, carla], []);

/** Story 04, step 7: Bob has skipped round 2, and Carla hasn't reached round 3. */
export const fridayRummy = game([ann, bob, carla], [
  ...scores(ann, [5, 20, 10]),
  ...scores(bob, [15, null, 25]),
  ...scores(carla, [0, 30]),
]);

/** Story 05: seven rounds played when Dan arrives. The average total is 64. */
export const lateArrival = game([ann, bob, carla, dan], [
  ...scores(ann, [5, 20, 10, 0, 6, 10, 0]),
  ...scores(bob, [15, 5, 25, 15, 0, 10, 7]),
  ...scores(carla, [0, 15, 5, 20, 14, 0, 10]),
]);

/** Story 06: Bob keeps Grandpa Joe's scores. */
export const withStandIn = game([ann, bob, grandpaJoe], [
  ...scores(ann, [5, 20]),
  ...scores(bob, [15, 10]),
  ...scores(grandpaJoe, [0]),
], { participation: [{ playerId: grandpaJoe.id, suspended: false }] });

/** Stories 08 and 09: Bob corrected round 1. Carla vouched for both versions, and Ann changed Ann's mind. */
export const corrected = game([ann, bob, carla], [
  ...scores(ann, [5]),
  ...scores(bob, [51]),
  { playerId: 'bob', round: 1, revision: 2, points: 15, at: minutesIn(12) },
  ...scores(carla, [0]),
], {
  verifications: [
    { playerId: 'bob', round: 1, revision: 1, verifierKey: 'carla', step: 1, confirmed: true, at: minutesIn(11) },
    { playerId: 'bob', round: 1, revision: 2, verifierKey: 'carla', step: 1, confirmed: true, at: minutesIn(13) },
    { playerId: 'bob', round: 1, revision: 2, verifierKey: 'ann', step: 1, confirmed: true, at: minutesIn(13) },
    { playerId: 'bob', round: 1, revision: 2, verifierKey: 'ann', step: 2, confirmed: false, at: minutesIn(14) },
  ],
});

/** Story 10: finished, with Ann and Carla tied for first. Dan never played. */
export const finished = game([ann, bob, carla, dan], [
  ...scores(ann, [5, 20, 10]),
  ...scores(bob, [15, 5, 25]),
  ...scores(carla, [0, 30, 5]),
], { events: [finish] });

/** Twelve players and thirty rounds, for trying out scrolling. */
export const largeGame = game(
  Array.from({ length: 12 }, (_, i) => member(`player-${i + 1}`, `Player ${i + 1}`)),
  Array.from({ length: 12 }, (_, i) =>
    scores(member(`player-${i + 1}`, ''), Array.from({ length: 30 }, (_r, round) => ((i + 3) * (round + 7)) % 41 - 5)),
  ).flat(),
  { settings: { win: 'high', target: 500 } },
);
