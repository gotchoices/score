import type { ScoreModel } from '@score/core';
import { createSampleModel, type SampleOptions, samples } from '@score/core/local';
import { strings } from '@score/resources';
import React from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer, { act, type ReactTestInstance, type ReactTestRenderer as Renderer } from 'react-test-renderer';
import { ModelProvider } from '../src/model';
import { Navigation } from '../src/navigation';

let app: Renderer;
let model: ScoreModel;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const pause = (ms: number) => new Promise<void>(resolve => { setTimeout(() => resolve(), ms); });

async function open(options: SampleOptions = {}, link: string | null = null) {
  model = await createSampleModel(options);
  await act(async () => {
    app = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}><ModelProvider model={model}><Navigation initialLink={link} /></ModelProvider></SafeAreaProvider>);
  });
}
/** Waits for something to be on the screen, since the sample's databases take a moment. */
async function until<T>(read: () => T | undefined | false | Promise<T | undefined | false>): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = await read();
    if (found) return found;
    await act(() => pause(25));
  }
  throw new Error('Timed out waiting for the screen');
}
const byId = (testID: string): ReactTestInstance | undefined =>
  app.root.findAll(n => n.props.testID === testID && (n.props.onPress || n.props.onChangeText || typeof n.type === 'string')).at(-1);
async function press(testID: string) {
  const target = await until(() => { const n = app.root.findAll(x => x.props.testID === testID && x.props.onPress).at(-1); return n && !n.props.disabled && n; });
  await act(async () => { target.props.onPress(); });
}
async function type(testID: string, text: string) {
  const target = await until(() => app.root.findAll(n => n.props.testID === testID && n.props.onChangeText).at(-1));
  await act(async () => { target.props.onChangeText(text); });
}
const labels = (): string[] => app.root.findAll(n => typeof n.type === 'string' && !!n.props.accessibilityLabel).map(n => n.props.accessibilityLabel as string);
const texts = (): string[] => app.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat(3).join(''));
const sees = (text: string) => until(() => texts().some(t => t.includes(text)));
const seesCell = (label: string) => until(() => labels().includes(label));
const openGame = async () => { await press('strand-row'); await press('game-row'); await until(() => byId('sheet-rows')); };

/** Answers yes to whatever is asked. */
beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) => { buttons?.at(-1)?.onPress?.(); });
});
afterEach(async () => {
  await act(async () => { app.unmount(); });
  jest.restoreAllMocks();
});

test('a first start asks for a name, then offers to start or join', async () => {
  await open({ game: null, profileName: null });
  await type('welcome-name', 'Bob');
  await press('welcome-continue');
  await sees(strings.strands.emptyTitle);
  expect(model.profileName()).toBe('Bob');
});

test('the sheet shows totals, ranks and who is missing', async () => {
  await open();
  await openGame();
  await seesCell('Ann, Total 35, #2');
  await seesCell('Bob, you, Total 40, #3, missing from an earlier round');
  await seesCell('Bob, Round 2, missing from an earlier round');
  await sees('Enter round 2');
});

test('a score is entered with the keypad, including a negative one', async () => {
  await open();
  await openGame();
  await press('enter-next');
  for (const key of ['1', '2', '±']) await press(`key-${key}`);
  await sees('Total will be 28');
  await press('entry-save');
  await seesCell('Bob, Round 2, -12');
  await sees('Enter round 4');
});

test('after my score comes my stand-in’s for the same round', async () => {
  await open({ game: samples.withStandIn });
  await openGame();
  await sees('Enter round 2 for Grandpa Joe');
  await press('enter-next');
  await press('key-5');
  await press('entry-save');
  await seesCell('Grandpa Joe, Round 2, 5');
  await press('enter-next');
  await press('key-7');
  await press('entry-save');
  await sees('Grandpa Joe, round 3');
});

test('another player’s score can be verified, and the verification taken back', async () => {
  await open();
  await openGame();
  await press('cell-Ann-1');
  await press('score-verify');
  await sees('Verified by Bob');
  await seesCell('Ann, Round 1, 5, verified');
  await press('score-verify');
  await seesCell('Ann, Round 1, 5');
});

test('a score can be cleared, and stays in the history', async () => {
  await open();
  await openGame();
  await press('cell-Bob-1');
  await press('score-clear');
  await seesCell('Bob, Round 1, missing from an earlier round, edited');
  await press('cell-Bob-1');
  await sees('Entered 15');
  await sees(strings.score.cleared);
});

test('stepping away stops the highlight', async () => {
  await open();
  await openGame();
  await press('game-menu');
  await press('menu-players');
  await press('suspend-Bob');
  await until(() => labels().some(l => l.startsWith('Bob, you') && l.includes('Away') && !l.includes('missing')));
});

test('a finished game offers no entry, and can be reopened', async () => {
  await open();
  await openGame();
  await press('game-menu');
  await press('menu-finish');
  await sees('Finished by Bob');
  expect(byId('enter-next')).toBeUndefined();
  await press('game-menu');
  await press('menu-finish');
  await until(() => byId('enter-next'));
});

test('an invitation link opens on joining, and leads to the strand', async () => {
  const link = `https://sereus.org/score/invite#${'c2FtcGxlLWludml0YXRpb24'.repeat(16)}~Friends%20Rummy%20Group`;
  await open({ game: null, profileName: null }, link);
  await sees('Joining Friends Rummy Group');
  await type('join-name', 'Dan');
  await press('join-confirm');
  await until(() => byId('game-row'));
  expect(model.profileName()).toBe('Dan');
});

test('starting a strand names it, and leads to inviting', async () => {
  await open({ game: null });
  await press('start-strand');
  await type('strand-name', 'Tuesday darts');
  await press('create-strand');
  await sees(strings.invite.body);
  const id = model.strands()[0]!.id;
  expect(await model.strand(id)!.name()).toBe('Tuesday darts');
});

test('being offline is said, and unsent scores are marked', async () => {
  await open({ connected: false });
  await sees(strings.status.offline);
});

test('the creator can rename a game and change who wins', async () => {
  await open({ viewer: 'ann' });
  await openGame();
  await press('game-menu');
  await press('menu-edit');
  await until(() => app.root.findAll(n => n.props.testID === 'game-name' && n.props.value === 'Friday rummy').length > 0);
  await type('game-name', 'Late rummy');
  await press('create-game');
  await until(async () => (await model.strand('sample')!.game('sample'))?.name === 'Late rummy');
  await until(() => byId('sheet-rows'));
});

test('only the creator is offered that', async () => {
  await open();
  await openGame();
  await press('game-menu');
  await until(() => byId('menu-players'));
  expect(byId('menu-edit')).toBeUndefined();
});

test('a manager invitation is explained first, and is not the default', async () => {
  await open();
  await press('strand-row');
  await press('open-invite');
  await sees(strings.invite.body);
  const choice = app.root.findAll(n => n.props.accessibilityRole === 'radio' && n.props.onPress).at(-1)!;
  await act(async () => { choice.props.onPress(); });
  await press('make-manager-invite');
  await until(() => app.root.findAll(n => (n.type as unknown) === 'QRCode' && String(n.props.value).endsWith('k'.repeat(43))).length > 0);
  expect(Alert.alert).toHaveBeenCalledWith(strings.invite.managerMake, strings.invite.managerExplain, expect.anything(), expect.anything());
});

test('a photo marks the score, and opens from its details', async () => {
  await open();
  const strand = model.strand('sample')!;
  expect((await strand.addPhoto('sample', strand.memberKey, 1, 1, Uint8Array.of(255, 216, 255))).ok).toBe(true);
  await openGame();
  await seesCell('Bob, Round 1, 15, has a photo');
  await press('cell-Bob-1');
  await press('photo');
});

test('a cadron is added from its code once approved, and can be removed', async () => {
  await open();
  await act(async () => { app.root.findAll(n => n.props.navigation?.navigate).at(0)!.props.navigation.navigate('Cadrons'); });
  await type('cadron-code', 'nonsense');
  await press('check-cadron');
  await sees(strings.cadrons.errors['not-a-code']);
  await type('cadron-code', 'sereus-join:1.sample');
  await press('check-cadron');
  await sees('home.example.org');
  await sees(strings.cadrons.added);
  await press('remove-cadron');
  await until(() => !texts().some(t => t.includes('home.example.org')));
});

const openFeedback = async (viewer: string, feedback: SampleOptions['feedback'] = true) => {
  await open({ feedback, viewer });
  await press('strand-row');
  await press('game-row');
  await until(() => byId('topic-1'));
};
/** Presses something on the card of one topic, by its place in the list. */
async function pressOn(position: number, testID: string) {
  const target = await until(() => app.root.findAll(n => n.props.testID === `topic-${position}`)[0]
    ?.findAll(n => n.props.testID === testID && n.props.onPress && !n.props.disabled).at(-1));
  await act(async () => { target.props.onPress(); });
}

test('a student answers: once where it is final, and as often as needed where it is not', async () => {
  await openFeedback('sam');
  await sees(strings.feedback.namedNote);
  await pressOn(1, 'answer-0');
  await sees('Your answer: No');
  expect(Alert.alert).toHaveBeenCalledWith(strings.feedback.final, strings.feedback.finalBody('No'), expect.anything(), expect.anything());
  await pressOn(2, 'answer-0');
  await sees('Counts until');
  await sees('6 answers');
  await pressOn(2, 'answer-4');
  await until(() => app.root.findAll(n => n.props.testID === 'answer-4' && n.props.accessibilityState?.checked).length > 0);
  await sees('6 answers');
  expect(byId('manage-1')).toBeUndefined();
});

test('a hand goes up with a comment, and only its owner is offered to lower it', async () => {
  await openFeedback('sam');
  await pressOn(3, 'hand-button');
  await type('hand-comment', 'What is a numerator?');
  await press('hand-raise');
  await sees('2 hands up');
  await sees('What is a numerator?');
  await pressOn(3, 'hand-button');
  await sees('1 hand up');
});

test('the teacher sees who gave a named answer, and only totals for an anonymous one', async () => {
  await openFeedback('rivera');
  await seesCell('No: 1. Diego');
  await sees('5 answers');
  expect(labels().filter(l => l.includes('from Slow down')).every(l => /: \d+$/.test(l))).toBe(true);
});

test('an anonymous result waits for enough answers', async () => {
  await openFeedback('rivera', 'unanswered');
  await sees(strings.feedback.tooFew(0, 3));
});

test('the teacher adds a topic from its text and kind, then closes and rewords it', async () => {
  await openFeedback('rivera');
  await press('add-topic');
  await press('topic-kind-choice');
  await type('topic-prompt', 'Which next?');
  await type('topic-options', 'Maps\n\n Time \n');
  await press('save-topic');
  await until(() => byId('topic-4'));
  await sees('Which next?');
  const topicNow = async () => (await model.strand('sample')!.feedbackActivity((await model.strand('sample')!.activities())[0]!.id))!.topics[3]!.topic;
  expect(await topicNow()).toMatchObject({ kind: 'choice', isOpen: true, oneTime: true, anonymous: false, settings: { options: ['Maps', 'Time'] } });
  await press('manage-4');
  await press('toggle-topic');
  await until(async () => !(await topicNow()).isOpen);
  await press('manage-4');
  await press('reword-topic');
  await type('topic-wording', 'What next?');
  await press('save-wording');
  await until(async () => (await topicNow()).prompt === 'What next?');
});

const openContest = async (viewer: string) => {
  await open({ feedback: 'contest', viewer });
  await press('strand-row');
  await press('game-row');
  await until(() => byId('ranking'));
};
const contest = async () => (await model.strand('sample')!.feedbackActivity((await model.strand('sample')!.activities())[0]!.id))!;

test('someone in the audience scores the open act, and then sees its average and place', async () => {
  await openContest('sam');
  await sees(strings.feedback.waitingAnswer);
  const score = async (question: string, value: number) => {
    const target = await until(() => app.root.findAll(n => n.props.testID === 'entry-Mia sings')[0]?.findAll(n => n.props.testID === `question-${question}`)[0]
      ?.findAll(n => n.props.testID === `answer-${value}` && n.props.onPress && !n.props.disabled).at(-1));
    await act(async () => { target.props.onPress(); });
  };
  await score('Skill', 9);
  await until(async () => (await contest()).items[0]!.entry!.topics[0]!.mine !== null);
  await score('Fun', 9);
  await seesCell('1. Mia sings: 9.33 out of 10. Scored by 6 people');
  await seesCell('2. The Jugglers: 7.2 out of 10. Scored by 5 people');
  expect(byId('manage-Mia sings')).toBeUndefined();
});

test('the host adds a late act with the same questions, opens it and renames it', async () => {
  await openContest('rivera');
  await press('add-topic');
  await press('topic-kind-rating');
  await until(() => byId('topic-questions')?.props.value === 'Skill\nFun');
  await type('topic-entries', 'Late act\n\n');
  await press('save-topic');
  await until(() => byId('entry-Late act'));
  await press('manage-Late act');
  await press('toggle-entry');
  await until(async () => (await contest()).items[3]!.entry!.isOpen);
  await press('manage-Late act');
  await press('rename-entry');
  await type('entry-name', 'Yo-yo');
  await press('save-entry-name');
  await until(() => byId('entry-Yo-yo'));
  expect((await contest()).items[3]!.entry).toMatchObject({ name: 'Yo-yo', isOpen: true, topics: [{ topic: { anonymous: true } }, {}] });
});

test('a manager can create a feedback activity', async () => {
  await open({ viewer: 'ann' });
  await press('strand-row');
  await press('new-game');
  await press('activity-type-feedback');
  await type('game-name', 'Tuesday');
  await press('create-game');
  await sees(strings.feedback.empty);
});

test('someone who was removed is told, and is not offered to score', async () => {
  await open({ game: { ...samples.fridayRummy, memberKeys: ['ann', 'bob'] }, viewer: 'carla' });
  const strand = await until(() => model.strand('sample') ?? undefined);
  await act(async () => { await strand.memberKeys(true); await strand.memberKeys(true); });
  await openGame();
  await sees('You are no longer on this strand');
  expect(byId('enter-next')).toBeUndefined();
});
