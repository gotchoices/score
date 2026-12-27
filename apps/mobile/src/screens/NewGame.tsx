import type { ActivityType, RegularSettings } from '@score/core';
import { strings } from '@score/resources';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Switch } from 'react-native';
import { report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Choices, Field, Page, Row, Txt, useColors } from '../ui';

export function NewGame({ navigation, route }: ScreenProps<'NewGame'>) {
  const { strandId, activityId, type: editing } = route.params;
  const model = useModel();
  const c = useColors();
  const [type, setType] = useState<ActivityType>(editing ?? 'regular');
  const feedback = type === 'feedback';
  const [name, setName] = useState('');
  const [win, setWin] = useState<RegularSettings['win']>('high');
  const [target, setTarget] = useState('');
  const [standIns, setStandIns] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: mine } = useStrandData(strandId, async strand =>
    (await strand.players()).filter(p => p.keeperKey === strand.memberKey && p.id !== p.keeperKey));
  const { data: existing } = useStrandData(strandId, async strand => {
    if (!activityId) return null;
    if (feedback) {
      const activity = await strand.feedbackActivity(activityId);
      return activity && { name: activity.name, settings: null };
    }
    const game = await strand.game(activityId);
    return game && { name: game.name, settings: game.activity.settings };
  });
  const loaded = !!existing;
  useLayoutEffect(() => { if (activityId) navigation.setOptions({ title: feedback ? strings.newGame.renameTitle : strings.newGame.editTitle }); }, [navigation, activityId, feedback]);
  // Once only, so that a change arriving from someone else doesn't replace what is being typed.
  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    if (!existing.settings) return;
    setWin(existing.settings.win);
    setTarget(existing.settings.target?.toString() ?? '');
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const goal = target.trim() ? Number(target) : undefined;
  const badTarget = goal !== undefined && !Number.isSafeInteger(goal);
  const create = async () => {
    const strand = model.strand(strandId);
    if (!strand) return;
    setBusy(true);
    const settings = goal === undefined ? { win } : { win, target: goal };
    if (activityId) {
      const saved = await (feedback ? strand.rename(activityId, name) : strand.updateRegular(activityId, name, settings));
      setBusy(false);
      if (report(saved)) navigation.goBack();
      return;
    }
    if (feedback) {
      const added = await strand.createFeedback(name);
      setBusy(false);
      if (report(added) && added.ok) navigation.replace('Feedback', { strandId, activityId: added.value });
      return;
    }
    const created = await strand.createRegular(name, settings);
    if (created.ok) for (const id of standIns) report(await strand.setParticipation(created.value, id, false));
    setBusy(false);
    if (report(created) && created.ok) navigation.replace('Sheet', { strandId, activityId: created.value });
  };
  return (
    <Page footer={<Button label={activityId ? strings.newGame.save : feedback ? strings.newGame.feedbackCreate : strings.newGame.create} busy={busy} disabled={!name.trim() || (!feedback && badTarget) || (!!activityId && !loaded)} onPress={() => { void create(); }} testID="create-game" />}>
      {activityId ? null : (
        <Choices label={strings.newGame.kind} value={type} onChange={setType} testID="activity-type"
          options={[{ value: 'regular', label: strings.newGame.scores }, { value: 'feedback', label: strings.newGame.feedback }]} />
      )}
      <Field label={feedback ? strings.newGame.feedbackLabel : strings.newGame.label} placeholder={feedback ? strings.newGame.feedbackPlaceholder : strings.newGame.placeholder} value={name} onChangeText={setName} maxLength={60} autoFocus={!activityId} testID="game-name" />
      {feedback && !activityId ? <Txt muted>{strings.newGame.feedbackNote}</Txt> : null}
      {feedback ? null : <>
      <Choices label={strings.newGame.wins} value={win} onChange={setWin}
        options={[{ value: 'high', label: strings.newGame.high }, { value: 'low', label: strings.newGame.low }, { value: 'none', label: strings.newGame.none }]} />
      <Field label={strings.newGame.target} note={badTarget ? strings.newGame.targetInvalid : strings.newGame.targetNote} value={target}
        onChangeText={setTarget} keyboardType="numbers-and-punctuation" maxLength={10} testID="game-target" />
      {activityId ? null : <Txt muted>{strings.newGame.everyone}</Txt>}
      {!activityId && mine?.length ? <Txt tone="heading">{strings.newGame.standIns}</Txt> : null}
      {(activityId ? [] : mine)?.map(p => (
        <Row key={p.id} title={p.name}>
          <Switch accessibilityLabel={p.name} value={standIns.includes(p.id)} trackColor={{ true: c.accent }} style={{ alignSelf: 'flex-start' }}
            onValueChange={on => setStandIns(on ? [...standIns, p.id] : standIns.filter(id => id !== p.id))} />
        </Row>
      ))}
      </>}
    </Page>
  );
}
