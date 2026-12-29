import { strings } from './strings.en.js';

interface Labelled {
  kind: string | null;
  settings: { labels?: string[]; options?: string[]; low?: string; high?: string };
}

/** What each of a topic's answers is called, by its number. `size` is how many there are. */
export function answerLabels({ kind, settings }: Labelled, size: number): string[] {
  const t = strings.feedback;
  switch (kind) {
    case 'yesno': return [t.no, t.yes];
    case 'level': return settings.labels ?? [];
    case 'choice': return settings.options ?? [];
    case 'scale': return Array.from({ length: size }, (_, i) => t.position(i + 1, size, settings.low ?? '', settings.high ?? ''));
    case 'rating': return Array.from({ length: size }, (_, i) => t.points(i + 1, size));
    default: return [];
  }
}

/** Which way a scale's answers lean, in words. `lean` runs from 0 to 1. */
export function leanText({ settings }: Labelled, lean: number): string {
  if (Math.abs(lean - 0.5) < 0.1) return strings.feedback.middle;
  return strings.feedback.leaning((lean < 0.5 ? settings.low : settings.high) ?? '');
}
