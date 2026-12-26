import type { ScoreModel } from '@score/core';

/** Builds made for testing can be opened on a sample game: `?sample=fridayRummy`, or `none` for a first visit. */
const SAMPLES = import.meta.env.DEV || import.meta.env.VITE_SAMPLES === '1';

export async function sampleModel(): Promise<ScoreModel | null> {
  if (!SAMPLES) return null;
  const name = new URLSearchParams(location.search).get('sample');
  if (!name) return null;
  const { createSampleModel, samples } = await import('@score/core/local');
  if (name === 'none') return createSampleModel({ game: null, profileName: null });
  const game = samples[name as 'fridayRummy'];
  const viewer = new URLSearchParams(location.search).get('as') ?? 'bob';
  return game ? createSampleModel({ game, viewer }) : null;
}
