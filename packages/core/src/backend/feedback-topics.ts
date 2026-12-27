import { generatePrivateKey, getPublicKey } from '@optimystic/quereus-plugin-crypto';
import {
  answerCount, buildFeedback, type FeedbackActivity, type FeedbackView, parseTopicSettings, type Topic, TOPIC_KINDS, type TopicKind,
  type TopicSettings,
} from '../model/feedback.js';
import { isFinished } from '../model/history.js';
import type { ActivityEvent, Player } from '../model/types.js';
import type { Signer } from '../protocol/sign.js';
import { fail, ok, type Result } from './result.js';
import { type Read, type Row, settingsObject, type SignedRows } from './signed-rows.js';

/**
 * Keeps the private key made for each anonymous topic. It is the only link between a member and their
 * answer, so it stays on the device.
 */
export interface AnswerKeys {
  get(topicId: string): string | undefined;
  save(topicId: string, privateKey: string): Promise<void>;
}

export function memoryAnswerKeys(): AnswerKeys {
  const keys = new Map<string, string>();
  return { get: id => keys.get(id), save: async (id, key) => { keys.set(id, key); } };
}

export interface NewTopic {
  prompt: string;
  kind: TopicKind;
  anonymous: boolean;
  oneTime: boolean;
  isOpen: boolean;
  settings: TopicSettings;
}

/** What feedback needs from the rest of the strand. */
export interface StrandReader {
  memberKeys(): Promise<string[]>;
  players(): Promise<Player[]>;
  events(activityId: string): Promise<ActivityEvent[]>;
}

const COLUMNS = 'Id, ActivityId, Position, Prompt, Kind, Anonymous, OneTime, Settings, IsOpen';

function toTopic(r: Read): Topic {
  return {
    id: String(r['Id']), position: Number(r['Position']), prompt: String(r['Prompt']),
    kind: TOPIC_KINDS.find(kind => kind === r['Kind']) ?? null,
    anonymous: Number(r['Anonymous']) === 1, oneTime: Number(r['OneTime']) === 1, isOpen: Number(r['IsOpen']) === 1,
    settings: parseTopicSettings(settingsObject(String(r['Settings']))),
  };
}

const signerOf = (privateKeyB64: string): Signer => (
  { privateKeyB64, publicKeyB64: getPublicKey(privateKeyB64, 'ed25519', 'base64url', 'base64url') as string });

/** The topics and answers of a strand's feedback activities. */
export class FeedbackTopics {
  constructor(
    private readonly rows: SignedRows,
    private readonly strand: StrandReader,
    private readonly keys: AnswerKeys,
    private readonly makeId: () => string,
    private readonly now: () => string,
  ) {}

  /** What this member sees of an activity, or null if there is no such activity. */
  async view(activityId: string): Promise<FeedbackView | null> {
    const [activity, memberKeys, players, topics, answers, events] = await Promise.all([
      this.rows.look('select CreatorKey from App.Activity where Id = ?', [activityId]),
      this.strand.memberKeys(),
      this.strand.players(),
      this.rows.look(`select ${COLUMNS} from App.Topic where ActivityId = ?`, [activityId]),
      this.rows.look('select TopicId, AnswerKey, Value, Comment, At from App.Answer where ActivityId = ?', [activityId]),
      this.strand.events(activityId),
    ]);
    if (!activity[0]) return null;
    const data: FeedbackActivity = {
      creatorKey: String(activity[0]['CreatorKey']), memberKeys, players, events,
      topics: topics.map(toTopic),
      answers: answers.map(r => ({
        topicId: String(r['TopicId']), key: String(r['AnswerKey']), value: Number(r['Value']),
        comment: r['Comment'] === null ? null : String(r['Comment']), at: String(r['At']),
      })),
    };
    return buildFeedback(data, {
      memberKey: this.rows.me.publicKeyB64, now: this.now(),
      keyFor: topic => {
        if (!topic.anonymous) return this.rows.me.publicKeyB64;
        const key = this.keys.get(topic.id);
        return key && signerOf(key).publicKeyB64;
      },
    });
  }

  /** Adds a topic after the others. Whether it is anonymous, and whether answers are final, can't be changed later. */
  async add(activityId: string, topic: NewTopic): Promise<Result<string>> {
    if (answerCount(topic) < 2) return fail('invalid-input', 'A topic needs at least two answers');
    const [last] = await this.rows.read('select max(Position) as Position from App.Topic where ActivityId = ?', [activityId]);
    const id = this.makeId();
    const added = await this.rows.insert('Topic', {
      Id: id, ActivityId: activityId, Position: Number(last?.['Position'] ?? 0) + 1, Prompt: topic.prompt.trim(), Kind: topic.kind,
      Anonymous: topic.anonymous ? 1 : 0, OneTime: topic.oneTime ? 1 : 0, Settings: JSON.stringify(topic.settings),
      IsOpen: topic.isOpen ? 1 : 0, Revision: 1,
    });
    return added.ok ? ok(id) : added;
  }

  setOpen(topicId: string, open: boolean): Promise<Result> {
    return this.change(topicId, () => ({ IsOpen: open ? 1 : 0 }));
  }

  /** Changes the question. Once someone has answered it, it is marked as reworded. */
  async reword(topicId: string, prompt: string): Promise<Result> {
    const answered = (await this.rows.read('select 1 as Found from App.Answer where TopicId = ? limit 1', [topicId])).length > 0;
    return this.change(topicId, row => {
      if (row['Prompt'] === prompt.trim()) return null;
      const settings = settingsObject(String(row['Settings']));
      return { Prompt: prompt.trim(), ...(answered ? { Settings: JSON.stringify({ ...settings, reworded: true }) } : {}) };
    });
  }

  /** Moves a topic one place up or down the list. */
  async move(activityId: string, topicId: string, by: -1 | 1): Promise<Result> {
    const order = (await this.rows.read('select Id, Position from App.Topic where ActivityId = ? order by Position, Id', [activityId]));
    const from = order.findIndex(r => r['Id'] === topicId);
    const to = from + by;
    if (from < 0 || !order[to]) return ok(undefined);
    [order[from], order[to]] = [order[to]!, order[from]!];
    for (const [index, row] of order.entries()) {
      if (Number(row['Position']) === index + 1) continue;
      const moved = await this.change(String(row['Id']), () => ({ Position: index + 1 }));
      if (!moved.ok) return moved;
    }
    return ok(undefined);
  }

  /** Answers a topic, or changes an answer. An answer given again counts from now. */
  async answer(topicId: string, value: number, comment: string | null = null): Promise<Result> {
    const [row] = await this.rows.look(`select ${COLUMNS} from App.Topic where Id = ?`, [topicId]);
    if (!row) return fail('invalid-input', 'There is no such topic');
    const topic = toTopic(row);
    const activityId = String(row['ActivityId']);
    if (!Number.isInteger(value) || value < 0 || value >= answerCount(topic)) return fail('invalid-input', 'That is not one of the answers');
    if (isFinished(await this.strand.events(activityId))) return fail('activity-finished', 'The activity is finished');
    if (!topic.isOpen) return fail('topic-closed', 'The topic is closed');

    const signer = topic.anonymous ? await this.keyFor(topicId) : this.rows.me;
    const key: Row = { TopicId: topicId, AnswerKey: signer.publicKeyB64 };
    if (topic.oneTime && (await this.rows.read('select 1 as Found from App.Answer where TopicId = ? and AnswerKey = ?', Object.values(key))).length) {
      return fail('already-answered', 'This topic takes one answer');
    }
    const now = this.now();
    return this.rows.replace('Answer', key, {
      ActivityId: activityId, Value: value, Comment: comment?.trim() || null,
      // The exact time would help to match an anonymous answer to a person.
      At: topic.anonymous ? `${now.slice(0, 16)}:00.000Z` : now,
    }, {}, signer);
  }

  /** The key for an anonymous topic. A new one is kept before it is used, or the answer could never be changed. */
  private async keyFor(topicId: string): Promise<Signer> {
    let key = this.keys.get(topicId);
    if (!key) {
      key = generatePrivateKey('ed25519', 'base64url') as string;
      await this.keys.save(topicId, key);
    }
    return signerOf(key);
  }

  /** Changes some of a topic's columns. The others keep what they have, including settings from a newer app. */
  private async change(topicId: string, changes: (row: Read) => Row | null): Promise<Result> {
    const [row] = await this.rows.read(`select ${COLUMNS} from App.Topic where Id = ?`, [topicId]);
    if (!row) return fail('invalid-input', 'There is no such topic');
    const { Id: _id, ...current } = row;
    const changed = changes(row);
    return changed ? this.rows.replace('Topic', { Id: topicId }, { ...(current as Row), ...changed }) : ok(undefined);
  }
}
