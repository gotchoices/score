import { TOPIC_DEFAULTS, TOPIC_KINDS, type TopicKind, type TopicSettings } from '@score/core';
import { strings } from '@score/resources';
import React, { useState } from 'react';
import { Switch } from 'react-native';
import { report, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Choices, Field, Page, Row, Txt, useColors } from '../ui';

const t = strings.newTopic;
const FADES = ['0', '5', '15', '45'] as const;
const lines = (text: string): string[] => text.split('\n').map(line => line.trim()).filter(Boolean);
const enough = (list: string[]): boolean => list.length >= 2 && list.length <= 10;

export function NewTopic({ navigation, route }: ScreenProps<'NewTopic'>) {
  const { strandId, activityId } = route.params;
  const model = useModel();
  const c = useColors();
  const [kind, setKind] = useState<TopicKind>('yesno');
  const [prompt, setPrompt] = useState('');
  const [levels, setLevels] = useState(strings.feedback.levels.join('\n'));
  const [options, setOptions] = useState('');
  const [low, setLow] = useState('');
  const [high, setHigh] = useState('');
  const [anonymous, setAnonymous] = useState(TOPIC_DEFAULTS.yesno.anonymous);
  const [oneTime, setOneTime] = useState(TOPIC_DEFAULTS.yesno.oneTime);
  const [fade, setFade] = useState<(typeof FADES)[number]>('0');
  const [totals, setTotals] = useState<TopicSettings['showTotals']>('always');
  const [comments, setComments] = useState(true);
  const [isOpen, setIsOpen] = useState(true);
  const [busy, setBusy] = useState(false);

  const choose = (next: TopicKind) => {
    const defaults = TOPIC_DEFAULTS[next];
    setKind(next);
    setAnonymous(defaults.anonymous);
    setOneTime(defaults.oneTime);
    setFade(FADES.find(f => Number(f) === defaults.fadeMinutes) ?? '0');
  };
  const own: Partial<TopicSettings> = kind === 'level' ? { labels: lines(levels) } : kind === 'choice' ? { options: lines(options) }
    : kind === 'scale' ? { low: low.trim(), high: high.trim(), steps: 5 } : kind === 'hand' ? { comments } : {};
  const ready = !!prompt.trim() && (kind !== 'level' || enough(own.labels!)) && (kind !== 'choice' || enough(own.options!)) && (kind !== 'scale' || (!!own.low && !!own.high));
  const add = async () => {
    const strand = model.strand(strandId);
    if (!strand) return;
    setBusy(true);
    const fades = kind !== 'hand' && !oneTime && fade !== '0';
    const added = await strand.feedback.add(activityId, {
      kind, prompt, anonymous, oneTime, isOpen, settings: { showTotals: kind === 'hand' ? 'always' : totals, ...own, ...(fades ? { fadeMinutes: Number(fade) } : {}) },
    });
    setBusy(false);
    if (report(added)) navigation.goBack();
  };
  const toggle = (label: string, value: boolean, onChange: (on: boolean) => void, testID: string) => (
    <Row title={label}><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: c.accent }} style={{ alignSelf: 'flex-start' }} testID={testID} /></Row>
  );
  return (
    <Page footer={<Button label={t.add} busy={busy} disabled={!ready} onPress={() => { void add(); }} testID="save-topic" />}>
      <Choices label={t.kind} value={kind} onChange={choose} vertical testID="topic-kind" options={TOPIC_KINDS.map(value => ({ value, label: t.kinds[value] }))} />
      <Field label={t.prompt} placeholder={t.examples[kind]} value={prompt} onChangeText={setPrompt} maxLength={300} multiline testID="topic-prompt" />
      {kind === 'level' ? <Field label={t.levels} note={t.onePerLine} value={levels} onChangeText={setLevels} multiline testID="topic-levels" /> : null}
      {kind === 'choice' ? <Field label={t.options} note={t.onePerLine} value={options} onChangeText={setOptions} multiline testID="topic-options" /> : null}
      {kind === 'scale' ? <>
        <Field label={t.low} placeholder={t.lowExample} value={low} onChangeText={setLow} maxLength={40} testID="topic-low" />
        <Field label={t.high} placeholder={t.highExample} value={high} onChangeText={setHigh} maxLength={40} testID="topic-high" />
      </> : null}
      <Txt tone="heading">{t.fixed}</Txt>
      <Choices label={t.names} value={anonymous ? 'anonymous' : 'named'} onChange={value => setAnonymous(value === 'anonymous')} testID="topic-names"
        options={[{ value: 'named', label: t.named }, { value: 'anonymous', label: t.anonymous }]} />
      {kind === 'hand' ? null : (
        <Choices label={t.change} value={oneTime ? 'once' : 'any'} onChange={value => setOneTime(value === 'once')} testID="topic-change"
          options={[{ value: 'once', label: t.once }, { value: 'any', label: t.any }]} />
      )}
      <Txt tone="heading">{t.more}</Txt>
      {kind === 'hand' ? toggle(t.comments, comments, setComments, 'topic-comments') : <>
        <Choices label={t.totals} value={totals} onChange={setTotals} testID="topic-totals"
          options={[{ value: 'always', label: t.always }, { value: 'afterAnswer', label: t.afterAnswer }]} />
        {oneTime ? null : <Choices label={t.fade} value={fade} onChange={setFade} testID="topic-fade" options={FADES.map(value => ({ value, label: value === '0' ? t.never : t.minutes(Number(value)) }))} />}
      </>}
      {toggle(t.openNow, isOpen, setIsOpen, 'topic-open')}
    </Page>
  );
}
