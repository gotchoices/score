import type { ActivityEvent, ScoreEntry, Verification } from './types.js';

/** The event that decides whether an activity is finished: highest seq, ties settled by id. */
export function latestEvent(events: readonly ActivityEvent[]): ActivityEvent | undefined {
  let latest: ActivityEvent | undefined;
  for (const event of events) {
    if (!latest || event.seq > latest.seq || (event.seq === latest.seq && event.id > latest.id)) latest = event;
  }
  return latest;
}

export const isFinished = (events: readonly ActivityEvent[]): boolean => latestEvent(events)?.kind === 'finish';

/** Keys of the members who currently vouch for one version of a score. */
export function verifiersOf(
  verifications: readonly Verification[],
  playerId: string,
  round: number,
  revision: number,
): string[] {
  const latest = new Map<string, Verification>();
  for (const v of verifications) {
    if (v.playerId !== playerId || v.round !== round || v.revision !== revision) continue;
    const seen = latest.get(v.verifierKey);
    if (!seen || v.step > seen.step) latest.set(v.verifierKey, v);
  }
  return [...latest.values()].filter(v => v.confirmed).map(v => v.verifierKey);
}

export interface ScoreVersion extends ScoreEntry {
  /** Every verification and withdrawal given for this version, by verifier and then in order. */
  verifications: Verification[];
}

/** Every version of one score, oldest first. */
export function scoreHistory(
  entries: readonly ScoreEntry[],
  verifications: readonly Verification[],
  playerId: string,
  round: number,
): ScoreVersion[] {
  return entries
    .filter(e => e.playerId === playerId && e.round === round)
    .sort((a, b) => a.revision - b.revision)
    .map(entry => ({
      ...entry,
      verifications: verifications
        .filter(v => v.playerId === playerId && v.round === round && v.revision === entry.revision)
        .sort((a, b) => (a.verifierKey < b.verifierKey ? -1 : a.verifierKey > b.verifierKey ? 1 : a.step - b.step)),
    }));
}
