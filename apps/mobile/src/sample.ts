import type { ScoreModel } from '@score/core';

/**
 * Development builds can be opened on a sample game instead of Sereus, to build and check screens:
 * `sereus-score://sample/<name>`, where the name is one of @score/core/local's samples, `none`,
 * or `feedback` or `teacher` for the sample class as a student or its teacher sees it. `contest` and `host` are the same for its talent show.
 */
export async function sampleModel(link: string | null): Promise<ScoreModel | null> {
  const name = __DEV__ ? link?.match(/^sereus-score:\/\/sample\/(\w+)/)?.[1] : undefined;
  if (!name) return null;
  const { createSampleModel, samples } = require('@score/core/local') as typeof import('@score/core/local');
  if (name === 'none') return createSampleModel({ game: null, profileName: null });
  if (name === 'feedback' || name === 'teacher') return createSampleModel({ feedback: true, viewer: name === 'teacher' ? 'rivera' : 'sam' });
  if (name === 'contest' || name === 'host') return createSampleModel({ feedback: 'contest', viewer: name === 'host' ? 'rivera' : 'sam' });
  const game = samples[name as 'fridayRummy'];
  return game ? createSampleModel({ game, viewer: game.memberKeys.includes('bob') ? 'bob' : game.memberKeys[0]! }) : null;
}
