import type { ScoreStrand } from '@score/core';
import { strings } from '@score/resources';
import { confirm, report } from './session.svelte';

/** Finishes or reopens an activity of any type, asking first. */
export async function setFinished(strand: ScoreStrand, activityId: string, finished: boolean): Promise<void> {
  if (finished && !(await confirm(strings.sheet.finish, strings.sheet.finishBody, strings.sheet.finish))) return;
  report(await (finished ? strand.finish(activityId) : strand.reopen(activityId)));
}

/**
 * Takes an activity off this person's list, asking first, or puts it back. If everyone else has
 * removed it, it is deleted. Resolves to whether it was done.
 */
export async function setRemoved(
  strand: ScoreStrand, activityId: string, removed: boolean, nameOf: (key: string) => string,
): Promise<boolean> {
  const keptBy = (await strand.activities()).find(a => a.id === activityId)?.keptBy ?? [];
  const last = removed && keptBy.every(key => key === strand.memberKey);
  if (removed) {
    const others = strings.sheet.stillKept(keptBy.filter(key => key !== strand.memberKey).map(nameOf).join(', '));
    const body = last ? strings.sheet.lastRemove : `${strings.sheet.removeBody} ${others}`;
    if (!(await confirm(strings.sheet.remove, body, last ? strings.sheet.deleteConfirm : strings.sheet.remove, last))) return false;
  }
  if (!report(await strand.setRemoved(activityId, removed))) return false;
  if (last) report(await strand.purge(activityId));
  return true;
}
