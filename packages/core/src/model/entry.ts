import type { Cell, Column, Sheet } from './sheet.js';

export interface NextEntry { column: Column; cell: Cell }

const firstBlank = (column: Column): Cell | null => column.cells.find(c => c.blank && c.canEnter) ?? column.next;

/** The viewer's players, with their own first and then their stand-ins. */
export const myColumns = (sheet: Sheet): Column[] =>
  sheet.columns.filter(c => c.mine).sort((a, b) => Number(a.isStandIn) - Number(b.isStandIn));

/** The order to show columns in: the viewer's own, their stand-ins, then everyone else. */
export const displayOrder = (sheet: Sheet): Column[] => [...myColumns(sheet), ...sheet.columns.filter(c => !c.mine)];

/** A player's score for a round, or the blank offered for a new one. */
export const cellAt = (column: Column, round: number): Cell | null =>
  column.cells[round - 1] ?? (column.next?.round === round ? column.next : null);

/** Every round to show, including a new one that someone here can enter. */
export const roundsToShow = (sheet: Sheet): number[] =>
  Array.from({ length: Math.max(sheet.rounds.length, ...sheet.columns.map(c => c.next?.round ?? 0)) }, (_, i) => i + 1);

/** The oldest blank that the viewer can fill, their own before a stand-in's. Players who are away are passed over. */
export function nextEntry(sheet: Sheet): NextEntry | null {
  return myColumns(sheet).filter(c => !c.suspended)
    .flatMap(column => { const cell = firstBlank(column); return cell ? [{ column, cell }] : []; })
    .sort((a, b) => a.cell.round - b.cell.round)[0] ?? null;
}

/** After a score is saved: the next of the viewer's players with a blank in the same round. */
export function followingEntry(sheet: Sheet, playerId: string, round: number): Column | null {
  const mine = myColumns(sheet);
  return mine.slice(mine.findIndex(c => c.player.id === playerId) + 1).find(c => !c.suspended && firstBlank(c)?.round === round) ?? null;
}
