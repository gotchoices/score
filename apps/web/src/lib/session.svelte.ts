import { createReader, type FeedbackGame, type Game, type Result, type ScoreModel, type ScoreStrand } from '@score/core';
import { strings } from '@score/resources';

interface Question { title: string; body: string; action: string; danger: boolean; answer: (yes: boolean) => void }

/** What the whole app shares: its model, and the message or question on top of the page. */
class Session {
  model = $state.raw<ScoreModel | null>(null);
  /** Rises whenever the model reports a change, so that whatever read it is drawn again. */
  version = $state(0);
  notice = $state<string | null>(null);
  question = $state.raw<Question | null>(null);

  use(model: ScoreModel): void {
    this.model = model;
    model.subscribe(() => { this.version++; });
  }
}
export const session = new Session();

/** The model. Reading it in a page or `$derived` follows changes to strands, the connection and unsent scores. */
export function live(): ScoreModel {
  void session.version;
  if (!session.model) throw new Error('The model is not ready');
  return session.model;
}

/** Tells the person why something was refused. Returns whether it worked. */
export function report(result: Result<unknown>): boolean {
  if (result.ok) return true;
  console.warn(`[score] ${result.error.kind}: ${result.error.message}`);
  session.notice = strings.errors[result.error.kind];
  return false;
}

export function confirm(title: string, body: string, action: string, danger = false): Promise<boolean> {
  return new Promise(resolve => {
    session.question = { title, body, action, danger, answer: yes => { session.question = null; resolve(yes); } };
  });
}

/** Something read from a strand, and read again whenever it changes. Create it while a component starts. */
export class StrandData<T> {
  data = $state.raw<T>();
  #reload: () => Promise<void> = async () => undefined;

  constructor(strandId: () => string, read: (strand: ScoreStrand) => Promise<T>) {
    $effect(() => {
      const id = strandId();
      const model = session.model;
      if (!model) return;
      let stopped = false;
      /** Resolves once everything saved before the call has been read. */
      const reload = createReader(async () => {
        try {
          const strand = model.strand(id);
          if (!strand) return;
          const next = await read(strand);
          if (!stopped) this.data = next;
        } catch (error) {
          // The next change, or the regular re-read, tries again.
          console.warn('[score] could not read the strand:', error);
        }
      });
      this.#reload = reload;
      const stop = model.watch(id, () => { void reload(); });
      return () => { stopped = true; stop(); };
    });
  }

  reload(): Promise<void> { return this.#reload(); }
}

/** A game with this browser's hidden players left out. Null if it has been deleted. */
export const gameData = (strandId: () => string, activityId: () => string): StrandData<Game | null> =>
  new StrandData(strandId, strand => strand.game(activityId(), session.model!.hidden(activityId())));

export const dateText = (iso: string): string => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};
export const listNames = (names: readonly string[]): string => names.join(', ') || strings.members.noName;

/** A feedback activity. Null if it has been deleted. */
export const feedbackData = (strandId: () => string, activityId: () => string): StrandData<FeedbackGame | null> =>
  new StrandData(strandId, strand => strand.feedbackActivity(activityId()));
