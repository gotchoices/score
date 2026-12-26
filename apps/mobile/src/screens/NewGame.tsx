import type { RegularSettings } from '@score/core';
import { strings } from '@score/resources';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Switch } from 'react-native';
import { report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Choices, Field, Page, Row, Txt, useColors } from '../ui';

export function NewGame({ navigation, route }: ScreenProps<'NewGame'>) {
  const { strandId, activityId } = route.params;
  const model = useModel();
  const c = useColors();
  const [name, setName] = useState('');
  const [win, setWin] = useState<RegularSettings['win']>('high');
  const [target, setTarget] = useState('');
  const [standIns, setStandIns] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: mine } = useStrandData(strandId, async strand =>
    (await strand.players()).filter(p => p.keeperKey === strand.memberKey && p.id !== p.keeperKey));
  const { data: existing } = useStrandData(strandId, async strand => (activityId ? strand.game(activityId) : null));
  const loaded = !!existing;
  useLayoutEffect(() => { if (activityId) navigation.setOptions({ title: strings.newGame.editTitle }); }, [navigation, activityId]);
  // Once only, so that a change arriving from someone else doesn't replace what is being typed.
  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setWin(existing.activity.settings.win);
    setTarget(existing.activity.settings.target?.toString() ?? '');
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const goal = target.trim() ? Number(target) : undefined;
  const badTarget = goal !== undefined && !Number.isSafeInteger(goal);
  const create = async () => {
    const strand = model.strand(strandId);
    if (!strand) return;
    setBusy(true);
    const settings = goal === undefined ? { win } : { win, target: goal };
    if (activityId) {
      const saved = await strand.updateRegular(activityId, name, settings);
      setBusy(false);
      if (report(saved)) navigation.goBack();
      return;
    }
    const created = await strand.createRegular(name, settings);
    if (created.ok) for (const id of standIns) report(await strand.setParticipation(created.value, id, false));
    setBusy(false);
    if (report(created) && created.ok) navigation.replace('Sheet', { strandId, activityId: created.value });
  };
  return (
    <Page footer={<Button label={activityId ? strings.newGame.save : strings.newGame.create} busy={busy} disabled={!name.trim() || badTarget || (!!activityId && !loaded)} onPress={() => { void create(); }} testID="create-game" />}>
      <Field label={strings.newGame.label} placeholder={strings.newGame.placeholder} value={name} onChangeText={setName} maxLength={60} autoFocus={!activityId} testID="game-name" />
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
    </Page>
  );
}
