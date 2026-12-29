import { isFinished, latestEvent } from './history.js';
import type { ActivityEvent, Player } from './types.js';

export const TOPIC_KINDS = ['yesno', 'level', 'hand', 'scale', 'choice', 'rating'] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

export interface TopicSettings {
  /** On a continuous topic, an answer stops counting after this long. */
  fadeMinutes?: number;
  showTotals: 'always' | 'afterAnswer';
  /** Level: the text for each step, from the lowest. */
  labels?: string[];
  /** Two-ended scale: what each end means, and how many positions there are. */
  low?: string;
  high?: string;
  steps?: number;
  /** Choice: the choices. */
  options?: string[];
  /** Rating: the entry being scored, such as an act. The question is what it is scored for. */
  entry?: string;
  /** Rating: the highest score. The lowest is 1, which is answer 0. */
  top?: number;
  /** Raised hand: a comment may go with it. */
  comments?: boolean;
  /** The question was reworded after someone had answered it. */
  reworded?: boolean;
}

export interface Topic {
  id: string;
  position: number;
  prompt: string;
  /** Null for a kind that this version of the app doesn't know. */
  kind: TopicKind | null;
  anonymous: boolean;
  oneTime: boolean;
  isOpen: boolean;
  settings: TopicSettings;
}

export interface Answer {
  topicId: string;
  /** A member's key on a named topic. On an anonymous one, a key that leads to nobody. */
  key: string;
  value: number;
  comment: string | null;
  at: string;
}

export interface FeedbackActivity {
  creatorKey: string;
  memberKeys: string[];
  players: Player[];
  topics: Topic[];
  answers: Answer[];
  events: ActivityEvent[];
}

export interface Tally {
  value: number;
  count: number;
  /** Who gave this answer. Empty on an anonymous topic. */
  names: string[];
}
export interface Hand { key: string; name: string | null; comment: string | null; at: string }

export interface TopicView {
  topic: Topic;
  /** My answer. `counts` is false once it has faded, and `until` is when it will. */
  mine: { value: number; comment: string | null; counts: boolean; until: string | null } | null;
  canAnswer: boolean;
  /** Answers that count now. For raised hands, the hands that are up. */
  count: number;
  /**
   * `answer-first`: the creator shows totals only to those who have answered.
   * `too-few`: an anonymous topic that few enough have answered for a total to give someone away.
   */
  results: 'shown' | 'answer-first' | 'too-few';
  /** One for each possible answer, in order. Empty unless results are shown. */
  tally: Tally[];
  /** The middle of a scale's answers, from 0 (the low end) to 1. Null unless shown. */
  lean: number | null;
  /** The average score of a rating, counting from 1. Null unless shown. */
  average: number | null;
  /** Hands that are up, in the order they went up. */
  hands: Hand[];
}

/** Everything a group scores about one entry, such as an act in a contest. */
export interface EntryView {
  name: string;
  /** One for each question asked about it. */
  topics: TopicView[];
  isOpen: boolean;
  /** `shown` once every question's result is. */
  results: TopicView['results'];
  /** The average of its questions' averages, to two decimals. Null until every question has one. */
  average: number | null;
  top: number;
  /** How many people have scored it. */
  count: number;
  /** Equal averages share a place. Null until it has an average. */
  rank: number | null;
}

/** What a list shows: a topic, or an entry with all its questions. */
export type FeedbackItem = { key: string; topic: TopicView; entry?: undefined } | { key: string; entry: EntryView; topic?: undefined };

export interface FeedbackView {
  /** This member created it, so they manage its topics. */
  mine: boolean;
  isMember: boolean;
  finished: boolean;
  /** Who finished it, while it is finished. */
  finishedBy: string | null;
  topics: TopicView[];
  /** The same topics as a list shows them. Entries that are closed come last for all but the creator. */
  items: FeedbackItem[];
  /** The entries that have a place, best first. */
  ranking: EntryView[];
}

/** An anonymous topic's totals are withheld until this many have answered. */
export const MIN_ANONYMOUS = 3;
const DEFAULT_STEPS = 5;
const MAX_STEPS = 11;
export const RATING_TOPS = [5, 10] as const;
/** How many entries, and questions about each, can be added in one go. */
export const MAX_ENTRIES = 30;
export const MAX_QUESTIONS = 5;

/** What a topic starts with, so that it needs only its text and kind. */
export const TOPIC_DEFAULTS: Record<TopicKind, { anonymous: boolean; oneTime: boolean; fadeMinutes?: number }> = {
  yesno: { anonymous: false, oneTime: true },
  level: { anonymous: true, oneTime: false },
  hand: { anonymous: false, oneTime: false },
  scale: { anonymous: true, oneTime: false, fadeMinutes: 5 },
  choice: { anonymous: false, oneTime: true },
  rating: { anonymous: true, oneTime: false },
};

/** Reads settings leniently: they come from other members' apps, and the database checks nothing. */
export function parseTopicSettings(raw: Record<string, unknown>): TopicSettings {
  const texts = (value: unknown): string[] | undefined =>
    (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : undefined);
  const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
  const positive = (value: unknown): number | undefined => (typeof value === 'number' && value > 0 && Number.isFinite(value) ? value : undefined);
  const settings = {
    fadeMinutes: positive(raw['fadeMinutes']),
    showTotals: raw['showTotals'] === 'afterAnswer' ? 'afterAnswer' as const : 'always' as const,
    labels: texts(raw['labels']), options: texts(raw['options']),
    low: text(raw['low']), high: text(raw['high']), steps: positive(raw['steps']),
    entry: text(raw['entry']), top: positive(raw['top']),
    comments: raw['comments'] === true || undefined, reworded: raw['reworded'] === true || undefined,
  };
  return Object.fromEntries(Object.entries(settings).filter(([, value]) => value !== undefined)) as unknown as TopicSettings;
}

/** How many answers a topic has to choose from. They are numbered from 0. */
export function answerCount({ kind, settings }: Pick<Topic, 'kind' | 'settings'>): number {
  switch (kind) {
    case 'yesno': case 'hand': return 2;
    case 'level': return settings.labels?.length ?? 0;
    case 'choice': return settings.options?.length ?? 0;
    case 'scale': return Math.min(MAX_STEPS, Math.max(2, Math.floor(settings.steps ?? DEFAULT_STEPS)));
    case 'rating': return Math.min(MAX_STEPS, Math.max(2, Math.floor(settings.top ?? 10)));
    default: return 0;
  }
}

export interface FeedbackViewer {
  memberKey: string;
  /** The key this device answered a topic with: on an anonymous topic, one that only it knows. */
  keyFor: (topic: Topic) => string | undefined;
  /** ISO time. */
  now: string;
}

const byTime = (a: Answer, b: Answer): number => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.key < b.key ? -1 : 1);

function viewTopic(topic: Topic, answers: Answer[], activity: FeedbackActivity, viewer: FeedbackViewer, finished: boolean): TopicView {
  const size = answerCount(topic);
  const now = Date.parse(viewer.now);
  const fade = topic.oneTime ? undefined : topic.settings.fadeMinutes;
  const fadesAt = (answer: Answer): number => (fade ? Date.parse(answer.at) + fade * 60_000 : Infinity);
  const valid = answers.filter(a => Number.isInteger(a.value) && a.value >= 0 && a.value < size);
  const current = valid.filter(a => fadesAt(a) > now && (topic.kind !== 'hand' || a.value === 1)).sort(byTime);

  const myKey = viewer.keyFor(topic);
  const own = myKey === undefined ? undefined : valid.find(a => a.key === myKey);
  const until = own ? fadesAt(own) : Infinity;
  const nameOf = (key: string): string | null => (topic.anonymous ? null : activity.players.find(p => p.id === key)?.name ?? null);

  // A raised hand asks to be noticed, so it is never withheld.
  // Someone who missed an entry can't score it once it has closed, so nothing is left to sway.
  const overdue = topic.kind === 'rating' && (!topic.isOpen || finished);
  const results = topic.kind !== 'hand' && topic.settings.showTotals === 'afterAnswer' && !own && !overdue && activity.creatorKey !== viewer.memberKey ? 'answer-first'
    : topic.kind !== 'hand' && topic.anonymous && current.length < MIN_ANONYMOUS ? 'too-few'
      : 'shown';
  const shown = results === 'shown' ? current : [];
  const mean = shown.length ? shown.reduce((sum, a) => sum + a.value, 0) / shown.length : null;
  return {
    topic,
    mine: own ? { value: own.value, comment: own.comment, counts: until > now, until: Number.isFinite(until) ? new Date(until).toISOString() : null } : null,
    canAnswer: size > 0 && topic.isOpen && !finished && activity.memberKeys.includes(viewer.memberKey) && !(topic.oneTime && own),
    count: current.length,
    results,
    tally: results !== 'shown' || topic.kind === 'hand' ? [] : Array.from({ length: size }, (_, value) => {
      const same = shown.filter(a => a.value === value);
      return { value, count: same.length, names: same.map(a => nameOf(a.key)).filter(name => name !== null).sort() };
    }),
    lean: topic.kind === 'scale' && mean !== null ? mean / (size - 1) : null,
    average: topic.kind === 'rating' && mean !== null ? mean + 1 : null,
    hands: topic.kind === 'hand' ? current.map(a => ({ key: a.key, name: nameOf(a.key), comment: a.comment, at: a.at })) : [],
  };
}

const entryOf = ({ kind, settings }: Topic): string | null => (kind === 'rating' ? settings.entry ?? '' : null);

/** Splits topics into those that belong together: all the questions about one entry, or a topic by itself. */
export function groupTopics<T>(topics: readonly T[], topicOf: (item: T) => Topic): T[][] {
  const entries = new Map<string, T[]>();
  const groups: T[][] = [];
  for (const item of topics) {
    const name = entryOf(topicOf(item));
    const group = name === null ? undefined : entries.get(name);
    if (group) { group.push(item); continue; }
    const started = [item];
    groups.push(started);
    if (name !== null) entries.set(name, started);
  }
  return groups;
}

function viewEntry(topics: TopicView[]): EntryView {
  const averages = topics.map(v => v.average);
  const complete = averages.every(a => a !== null);
  return {
    name: topics[0]!.topic.settings.entry ?? '', topics,
    isOpen: topics.some(v => v.topic.isOpen),
    results: topics.find(v => v.results !== 'shown')?.results ?? 'shown',
    average: complete ? Math.round((100 * averages.reduce<number>((sum, a) => sum + a!, 0)) / averages.length) / 100 : null,
    top: answerCount(topics[0]!.topic),
    count: Math.max(...topics.map(v => v.count)),
    rank: null,
  };
}

/** Gives each entry with an average its place. A score out of 5 counts for as much as one out of 10. */
function rankEntries(entries: EntryView[]): EntryView[] {
  const worth = (e: EntryView): number => e.average! / e.top;
  const ranked = entries.filter(e => e.average !== null).sort((a, b) => worth(b) - worth(a));
  ranked.forEach((e, i) => {
    const before = ranked[i - 1];
    e.rank = before && worth(before) === worth(e) ? before.rank : i + 1;
  });
  return ranked;
}

/** Works out what one member sees of a feedback activity. */
export function buildFeedback(activity: FeedbackActivity, viewer: FeedbackViewer): FeedbackView {
  const finished = isFinished(activity.events);
  const mine = activity.creatorKey === viewer.memberKey;
  const topics = [...activity.topics]
    .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))
    .map(topic => viewTopic(topic, activity.answers.filter(a => a.topicId === topic.id), activity, viewer, finished))
    // A topic that hasn't been put to anyone yet is only its creator's business.
    .filter(({ topic }) => mine || topic.isOpen || activity.answers.some(a => a.topicId === topic.id));
  const items = groupTopics(topics, view => view.topic).map((group): FeedbackItem => {
    const [first] = group;
    return first!.topic.kind === 'rating' ? { key: first!.topic.id, entry: viewEntry(group) } : { key: first!.topic.id, topic: first! };
  });
  // Someone scoring a contest should find the act that is on without looking for it.
  const done = (item: FeedbackItem): number => (!mine && item.entry && !item.entry.isOpen ? 1 : 0);
  items.sort((a, b) => done(a) - done(b));
  return {
    mine, finished, topics, items,
    ranking: rankEntries(items.flatMap(item => item.entry ?? [])),
    isMember: activity.memberKeys.includes(viewer.memberKey),
    finishedBy: finished ? latestEvent(activity.events)?.memberKey ?? null : null,
  };
}
