import { isFinished, latestEvent } from './history.js';
import type { ActivityEvent, Player } from './types.js';

export const TOPIC_KINDS = ['yesno', 'level', 'hand', 'scale', 'choice'] as const;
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
  /** Hands that are up, in the order they went up. */
  hands: Hand[];
}

export interface FeedbackView {
  /** This member created it, so they manage its topics. */
  mine: boolean;
  isMember: boolean;
  finished: boolean;
  /** Who finished it, while it is finished. */
  finishedBy: string | null;
  topics: TopicView[];
}

/** An anonymous topic's totals are withheld until this many have answered. */
export const MIN_ANONYMOUS = 3;
const DEFAULT_STEPS = 5;
const MAX_STEPS = 11;

/** What a topic starts with, so that it needs only its text and kind. */
export const TOPIC_DEFAULTS: Record<TopicKind, { anonymous: boolean; oneTime: boolean; fadeMinutes?: number }> = {
  yesno: { anonymous: false, oneTime: true },
  level: { anonymous: true, oneTime: false },
  hand: { anonymous: false, oneTime: false },
  scale: { anonymous: true, oneTime: false, fadeMinutes: 5 },
  choice: { anonymous: false, oneTime: true },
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
  const results = topic.kind !== 'hand' && topic.settings.showTotals === 'afterAnswer' && !own && activity.creatorKey !== viewer.memberKey ? 'answer-first'
    : topic.kind !== 'hand' && topic.anonymous && current.length < MIN_ANONYMOUS ? 'too-few'
      : 'shown';
  const shown = results === 'shown' ? current : [];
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
    lean: topic.kind === 'scale' && shown.length ? shown.reduce((sum, a) => sum + a.value, 0) / shown.length / (size - 1) : null,
    hands: topic.kind === 'hand' ? current.map(a => ({ key: a.key, name: nameOf(a.key), comment: a.comment, at: a.at })) : [],
  };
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
  return {
    mine, finished, topics,
    isMember: activity.memberKeys.includes(viewer.memberKey),
    finishedBy: finished ? latestEvent(activity.events)?.memberKey ?? null : null,
  };
}
