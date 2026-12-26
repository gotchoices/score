import { isFinished, verifiersOf } from './history.js';
import type { Player, RegularActivity, ScoreEntry } from './types.js';

/** `mild`: only the latest round is missing. `strong`: an earlier one is. */
export type Missing = 'none' | 'mild' | 'strong';

export interface Cell {
  round: number;
  /** Null for a blank, including a score that was cleared. */
  points: number | null;
  /** The current revision, or 0 if nothing was ever entered. The next write uses one more. */
  revision: number;
  /** Changed since it was first entered. A cleared score counts. */
  edited: boolean;
  /** Members who vouch for the current version. */
  verifiedBy: string[];
  /** How many photos support the current version. */
  photos: number;
  /** No score here, in a round that someone else has a score for. */
  blank: boolean;
  /** How to highlight a blank. A suspended player's blanks are not highlighted. */
  missing: Missing;
  /** The viewer keeps this player and the activity is unfinished. */
  canEnter: boolean;
}

export interface Column {
  player: Player;
  isStandIn: boolean;
  /** The viewer keeps this player. */
  mine: boolean;
  suspended: boolean;
  /** One for each of the sheet's rounds. */
  cells: Cell[];
  /** The blank for a new round, offered to the keeper once no blank is left. */
  next: Cell | null;
  /** The most serious highlight among the cells. */
  missing: Missing;
  total: number;
  /** Null until the player has a score, or when neither high nor low wins. Ties share a rank. */
  rank: number | null;
  targetReached: boolean;
}

export interface Sheet {
  /** Every round up to the latest that anyone has a score for. */
  rounds: number[];
  columns: Column[];
  /** Players the viewer has hidden. They still count in the ranks and the average. */
  hidden: Player[];
  /** The mean total of players who have a score, or null if nobody has. Not rounded. */
  averageTotal: number | null;
  finished: boolean;
  /** The viewer's stand-ins who are not in this activity, and could be added. */
  availableStandIns: Player[];
}

export interface Viewer {
  memberKey: string;
  /** Ids of the players this viewer has hidden in this activity. */
  hidden?: readonly string[];
}

const isStandIn = (player: Player): boolean => player.id !== player.keeperKey;

/** Each player's current version of each score, by player id and then round. */
function currentEntries(entries: readonly ScoreEntry[]): Map<string, Map<number, ScoreEntry>> {
  const current = new Map<string, Map<number, ScoreEntry>>();
  for (const entry of entries) {
    let rounds = current.get(entry.playerId);
    if (!rounds) current.set(entry.playerId, (rounds = new Map()));
    const seen = rounds.get(entry.round);
    if (!seen || entry.revision > seen.revision) rounds.set(entry.round, entry);
  }
  return current;
}

/** Works out the score sheet that one viewer sees. The rules are in docs/Design.md, "Regular scoring". */
export function buildSheet(activity: RegularActivity, viewer: Viewer): Sheet {
  const { settings, verifications } = activity;
  const finished = isFinished(activity.events);
  const members = new Set(activity.memberKeys);
  const participation = new Map(activity.participation.map(p => [p.playerId, p]));
  const current = currentEntries(activity.entries);
  const hiddenIds = new Set(viewer.hidden);

  const hasScore = (player: Player): boolean =>
    [...(current.get(player.id)?.values() ?? [])].some(e => e.points !== null);
  const takesPart = (player: Player): boolean => {
    if (hasScore(player)) return true;
    if (finished || !members.has(player.keeperKey)) return false;
    return !isStandIn(player) || participation.has(player.id);
  };
  const players = activity.players.filter(takesPart);

  /** Rounds that at least one player has a score for. */
  const scored = new Set<number>();
  for (const player of players) {
    for (const entry of current.get(player.id)?.values() ?? []) if (entry.points !== null) scored.add(entry.round);
  }
  const lastRound = [...scored].reduce((a, b) => Math.max(a, b), 0);
  const rounds = Array.from({ length: lastRound }, (_, i) => i + 1);

  const columns = players.map((player): Column => {
    const mine = player.keeperKey === viewer.memberKey;
    const canEnter = mine && !finished && members.has(player.keeperKey);
    const suspended = participation.get(player.id)?.suspended ?? false;
    const highlight = !finished && !suspended && members.has(player.keeperKey);

    const cell = (round: number): Cell => {
      const entry = current.get(player.id)?.get(round);
      const points = entry?.points ?? null;
      const blank = points === null && scored.has(round);
      const missing = !blank || !highlight ? 'none' : round === lastRound ? 'mild' : 'strong';
      return {
        round,
        points,
        revision: entry?.revision ?? 0,
        edited: (entry?.revision ?? 0) > 1,
        verifiedBy: entry && points !== null ? verifiersOf(verifications, player.id, round, entry.revision) : [],
        photos: entry ? activity.proofs.filter(p => p.playerId === player.id && p.round === round && p.revision === entry.revision).length : 0,
        blank,
        missing,
        canEnter,
      };
    };

    const cells = rounds.map(cell);
    const total = cells.reduce((sum, c) => sum + (c.points ?? 0), 0);
    return {
      player,
      isStandIn: isStandIn(player),
      mine,
      suspended,
      cells,
      next: canEnter && !cells.some(c => c.blank) ? cell(lastRound + 1) : null,
      missing: cells.some(c => c.missing === 'strong') ? 'strong' : cells.some(c => c.missing === 'mild') ? 'mild' : 'none',
      total,
      rank: null,
      targetReached: settings.target !== undefined && hasScore(player) && total >= settings.target,
    };
  });

  const ranked = columns.filter(c => hasScore(c.player));
  if (settings.win !== 'none') {
    const beats = (a: number, b: number): boolean => (settings.win === 'high' ? a > b : a < b);
    for (const column of ranked) column.rank = 1 + ranked.filter(other => beats(other.total, column.total)).length;
  }

  return {
    rounds,
    columns: columns.filter(c => !hiddenIds.has(c.player.id)),
    hidden: players.filter(p => hiddenIds.has(p.id)),
    averageTotal: ranked.length ? ranked.reduce((sum, c) => sum + c.total, 0) / ranked.length : null,
    finished,
    availableStandIns: finished ? []
      : activity.players.filter(p => isStandIn(p) && p.keeperKey === viewer.memberKey && !players.includes(p)),
  };
}

/** The blanks that "Fill my blanks with zero" fills for one of the viewer's players. */
export function blanksToFill(sheet: Sheet, playerId: string): Cell[] {
  const column = sheet.columns.find(c => c.player.id === playerId);
  return column ? column.cells.filter(c => c.canEnter && c.blank) : [];
}
