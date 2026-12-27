import { describe, expect, it } from 'vitest';
import { openFeedbackSample, sampleTopic } from '../local/index.js';
import { buildFeedback, type FeedbackView, type TopicView } from '../model/feedback.js';
import type { Result } from './result.js';
import type { ScoreStrand } from './score-strand.js';

const value = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`${result.error.kind}: ${result.error.message}`);
  return result.value;
};
const kind = (result: Result<unknown>): string => (result.ok ? 'ok' : result.error.kind);
const view = async (strand: ScoreStrand, id: string): Promise<FeedbackView> => (await strand.feedback.view(id))!;
const topic = async (strand: ScoreStrand, id: string, topicId: string): Promise<TopicView | undefined> =>
  (await view(strand, id)).topics.find(t => t.topic.id === topicId);
const later = (minutes: number) => () => new Date(Date.now() + minutes * 60_000).toISOString();

describe('answers', () => {
  it('on a named topic say who gave them, and a one-time one is final', async () => {
    const { as, activityId, topics } = await openFeedbackSample();
    const sam = as('sam');
    value(await sam.feedback.answer(topics.reading, 0));
    const reading = (await topic(as('rivera'), activityId, topics.reading))!;
    expect(reading.tally[0]!.names).toContain('Sam');
    expect(reading.count).toBe(5);
    expect(await topic(sam, activityId, topics.reading)).toMatchObject({ canAnswer: false, mine: { value: 0, counts: true, until: null } });
    expect(kind(await sam.feedback.answer(topics.reading, 1))).toBe('already-answered');
  });

  it('on an anonymous topic leave no trace of who gave them', async () => {
    const { as, activityId, topics, db } = await openFeedbackSample();
    const sam = as('sam');
    value(await sam.feedback.answer(topics.pace, 0));
    expect(await topic(sam, activityId, topics.pace)).toMatchObject({ mine: { value: 0 }, count: 6 });
    value(await sam.feedback.answer(topics.pace, 4));
    const pace = (await topic(as('rivera'), activityId, topics.pace))!;
    expect(pace).toMatchObject({ count: 6, mine: null });
    expect(pace.tally.flatMap(t => t.names)).toEqual([]);

    const members = await sam.memberKeys();
    for await (const row of db.eval('select * from App.Answer where TopicId = ?', [topics.pace])) {
      expect(members.some(key => JSON.stringify(row).includes(key))).toBe(false);
      expect(String(row['At'])).toMatch(/:00\.000Z$/);
    }
  });

  it('must be among those offered, to an open topic, in an unfinished activity', async () => {
    const { as, activityId, topics } = await openFeedbackSample();
    const [rivera, sam] = [as('rivera'), as('sam')];
    for (const wrong of [-1, 5, 1.5]) expect(kind(await sam.feedback.answer(topics.pace, wrong))).toBe('invalid-input');
    value(await rivera.feedback.setOpen(topics.pace, false));
    expect(kind(await sam.feedback.answer(topics.pace, 1))).toBe('topic-closed');
    expect((await topic(sam, activityId, topics.pace))!.canAnswer).toBe(false);
    value(await rivera.feedback.setOpen(topics.pace, true));
    value(await rivera.finish(activityId));
    expect(kind(await sam.feedback.answer(topics.pace, 1))).toBe('activity-finished');
  });

  it('come only from members', async () => {
    const { as, db, topics } = await openFeedbackSample();
    const sam = as('sam');
    await db.exec('delete from Strand.Member where Key = ?', [sam.memberKey]);
    expect(kind(await sam.feedback.answer(topics.reading, 1))).toBe('not-member');
  });
});

describe('totals', () => {
  it('fade, and an answer given again counts from then', async () => {
    const { as, activityId, topics } = await openFeedbackSample();
    value(await as('sam').feedback.answer(topics.pace, 2));
    const samLater = as('sam', later(7));
    expect(await topic(samLater, activityId, topics.pace)).toMatchObject({ count: 0, results: 'too-few', mine: { value: 2, counts: false } });
    value(await samLater.feedback.answer(topics.pace, 2));
    expect(await topic(samLater, activityId, topics.pace)).toMatchObject({ count: 1, mine: { counts: true } });
  });

  it('are withheld on an anonymous topic until three have answered', async () => {
    const { as, activityId, topics } = await openFeedbackSample({ answered: false });
    const rivera = as('rivera');
    for (const [i, name] of ['sam', 'ana', 'ben'].entries()) {
      const pace = await topic(rivera, activityId, topics.pace);
      expect(pace).toMatchObject({ count: i, results: 'too-few', tally: [], lean: null });
      value(await as(name).feedback.answer(topics.pace, 0));
    }
    expect(await topic(rivera, activityId, topics.pace)).toMatchObject({ count: 3, results: 'shown', lean: 0 });
  });

  it('can wait for each person to answer first, but not for the creator', async () => {
    const { as, activityId } = await openFeedbackSample();
    const [rivera, sam, ana] = [as('rivera'), as('sam'), as('ana')];
    const id = value(await rivera.feedback.add(activityId, sampleTopic('Next?', 'choice', { options: ['Maps', 'Time'], showTotals: 'afterAnswer' })));
    value(await ana.feedback.answer(id, 1));
    expect(await topic(sam, activityId, id)).toMatchObject({ results: 'answer-first', tally: [] });
    expect((await topic(rivera, activityId, id))!.tally.map(t => t.count)).toEqual([0, 1]);
    value(await sam.feedback.answer(id, 0));
    expect((await topic(sam, activityId, id))!.tally.map(t => t.names)).toEqual([['Sam'], ['Ana']]);
  });

  it('ignore answers that make no sense', async () => {
    const { as, activityId } = await openFeedbackSample();
    const key = await as('rivera').memberKeys();
    const topics = (await view(as('rivera'), activityId)).topics.map(t => t.topic).slice(0, 1);
    const answers = [9, -1, 0.5, 1].map((n, i) => ({ topicId: topics[0]!.id, key: key[i]!, value: n, comment: null, at: 'not a time' }));
    const seen = buildFeedback(
      { creatorKey: key[0]!, memberKeys: key, players: [], events: [], topics, answers }, { memberKey: key[0]!, keyFor: () => key[0], now: later(0)() });
    expect(seen.topics[0]).toMatchObject({ count: 1, mine: null, canAnswer: true });
  });
});

describe('raised hands', () => {
  it('are listed in the order they went up, until each person lowers their own', async () => {
    const { as, activityId, topics } = await openFeedbackSample({ answered: false });
    value(await as('ana', later(-2)).feedback.answer(topics.question, 1, ' Why? '));
    value(await as('sam', later(-1)).feedback.answer(topics.question, 1));
    const hands = async () => (await topic(as('rivera'), activityId, topics.question))!.hands.map(h => [h.name, h.comment]);
    expect(await hands()).toEqual([['Ana', 'Why?'], ['Sam', null]]);
    value(await as('ana').feedback.answer(topics.question, 0));
    expect(await hands()).toEqual([['Sam', null]]);
  });

  it('are shown at once even when anonymous, without a name', async () => {
    const { as, activityId } = await openFeedbackSample();
    const id = value(await as('rivera').feedback.add(activityId, sampleTopic('Anything unclear?', 'hand', { comments: true }, { anonymous: true })));
    value(await as('sam').feedback.answer(id, 1, 'All of it'));
    expect((await topic(as('ana'), activityId, id))).toMatchObject({ results: 'shown', count: 1, hands: [{ name: null, comment: 'All of it' }] });
  });
});

describe('topics', () => {
  it("belong to the activity's creator, who can reword, reorder, open and close them", async () => {
    const { as, activityId, topics } = await openFeedbackSample();
    const [rivera, sam] = [as('rivera'), as('sam')];
    expect(kind(await sam.feedback.add(activityId, sampleTopic('Mine?', 'yesno')))).toBe('not-creator');
    expect(kind(await sam.feedback.setOpen(topics.pace, false))).toBe('not-creator');

    const fresh = value(await rivera.feedback.add(activityId, sampleTopic('Lunch', 'yesno', {}, { isOpen: false })));
    value(await rivera.feedback.reword(fresh, 'Lunch now?'));
    value(await rivera.feedback.reword(topics.pace, 'And the pace?'));
    const now = await view(rivera, activityId);
    expect(now.topics.find(t => t.topic.id === fresh)!.topic).toMatchObject({ prompt: 'Lunch now?', settings: { showTotals: 'always' } });
    expect(now.topics.find(t => t.topic.id === topics.pace)!.topic.settings).toMatchObject({ reworded: true, low: 'Slow down', fadeMinutes: 5 });

    value(await rivera.feedback.move(activityId, topics.question, -1));
    value(await rivera.feedback.move(activityId, topics.reading, -1));
    expect((await view(rivera, activityId)).topics.map(t => t.topic.id)).toEqual([topics.reading, topics.question, topics.pace, fresh]);
    // One that was never put to the class is not shown to it.
    expect((await view(sam, activityId)).topics.map(t => t.topic.id)).toEqual([topics.reading, topics.question, topics.pace]);
  });

  it('need text and at least two answers', async () => {
    const { as, activityId } = await openFeedbackSample();
    const { feedback } = as('rivera');
    expect(kind(await feedback.add(activityId, sampleTopic('  ', 'yesno')))).toBe('invalid-input');
    expect(kind(await feedback.add(activityId, sampleTopic('Next?', 'choice', { options: ['Only'] })))).toBe('invalid-input');
  });
});

describe('the activity', () => {
  it('can be renamed, and is deleted with its topics and answers once everyone has removed it', async () => {
    const { as, activityId, db } = await openFeedbackSample({ students: 2 });
    const [rivera, sam, ana] = [as('rivera'), as('sam'), as('ana')];
    expect(kind(await sam.rename(activityId, 'Mine'))).toBe('not-creator');
    value(await rivera.rename(activityId, 'Wednesday'));
    expect(await sam.feedbackActivity(activityId)).toMatchObject({ name: 'Wednesday', mine: false, isMember: true });
    for (const member of [rivera, sam, ana]) value(await member.setRemoved(activityId, true));
    value(await sam.purge(activityId));
    for await (const row of db.eval('select (select count(*) from App.Topic) + (select count(*) from App.Answer) as n')) expect(Number(row['n'])).toBe(0);
    expect(await sam.feedbackActivity(activityId)).toBeNull();
  });

  it('holds a class of 100', async () => {
    const { as, activityId } = await openFeedbackSample({ students: 100 });
    expect((await view(as('rivera'), activityId)).topics[1]!.count).toBe(99);
  });
});
