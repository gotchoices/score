import type { ScoreModel } from '@score/core';

/** Builds made for testing can be opened on a sample game: `?sample=fridayRummy`, `feedback` for a class, `contest` for its talent show,
 * or `none` for a first visit. `as` says whose browser it is. */
const SAMPLES = import.meta.env.DEV || import.meta.env.VITE_SAMPLES === '1';

export async function sampleModel(): Promise<ScoreModel | null> {
  if (!SAMPLES) return null;
  const name = new URLSearchParams(location.search).get('sample');
  if (!name) return null;
  const { createSampleModel, samples } = await import('@score/core/local');
  if (name === 'none') return createSampleModel({ game: null, profileName: null });
  const viewer = new URLSearchParams(location.search).get('as') ?? undefined;
  if (name === 'feedback' || name === 'contest') return createSampleModel({ feedback: name === 'contest' ? name : true, ...(viewer ? { viewer } : {}) });
  const game = samples[name as 'fridayRummy'];
  return game ? createSampleModel({ game, viewer: viewer ?? 'bob' }) : null;
}
