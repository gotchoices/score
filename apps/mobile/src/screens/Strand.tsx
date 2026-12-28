import type { ActivitySummary } from '@score/core';
import { strings } from '@score/resources';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Alert } from 'react-native';
import { confirm, report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { StatusBanner } from '../StatusBanner';
import { Banner, Button, Busy, dateText, listNames, Page, Row, Txt } from '../ui';

export function Strand({ navigation, route }: ScreenProps<'Strand'>) {
  const { strandId } = route.params;
  const model = useModel();
  const summary = model.strands().find(s => s.id === strandId);
  const [showRemoved, setShowRemoved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { data } = useStrandData(strandId, async strand => {
    const [activities, players, members, managers, waiting] = await Promise.all([
      strand.activities(), strand.players(), strand.memberKeys(), strand.managerKeys(), strand.waitingManagers(),
    ]);
    return { activities, players, members, managers, waiting, me: strand.memberKey };
  });
  useLayoutEffect(() => navigation.setOptions({ title: summary?.name || strings.strands.unnamed }), [navigation, summary?.name]);

  // Someone who closed the app before confirming a name has none here yet.
  const nameless = !!data && !data.players.some(p => p.id === data.me);
  useEffect(() => {
    const name = model.profileName();
    if (nameless && name) void model.strand(strandId)?.setPlayerName(name);
  }, [nameless, model, strandId]);

  const forget = async (body: string) => {
    if (!(await confirm(strings.strand.leave, body, strings.strand.forgetAnyway, true))) return;
    if (report(await model.forget(strandId))) navigation.popToTop();
  };
  const leave = async () => {
    if (!(await confirm(strings.strand.leave, strings.strand.leaveBody, strings.strand.leaveConfirm, true))) return;
    setLeaving(true);
    const left = await model.leave(strandId);
    setLeaving(false);
    if (left.ok) navigation.popToTop();
    else if (left.kind === 'only-manager') await confirm(strings.strand.leave, strings.strand.onlyManager, strings.strand.members).then(yes => { if (yes) navigation.navigate('Members', { strandId }); });
    else await forget(left.kind === 'unsent' ? strings.strand.unsentLeave : strings.strand.leaveFailed);
  };

  if (!data) return <><StatusBanner strandId={strandId} />
    <Page>
      {summary?.removed ? null : summary?.state === 'failed' ? <Txt center>{strings.strands.failed}</Txt> : <Busy text={strings.strands.opening} />}
      <Button label={strings.strand.leave} kind="plain" busy={leaving} onPress={() => { void leave(); }} testID="leave-strand" />
    </Page>
  </>;
  const isManager = data.managers.includes(data.me);
  const gone = !!model.strand(strandId)?.removed;
  const managerNames = data.players.filter(p => p.id === p.keeperKey && data.managers.includes(p.id)).map(p => p.name);
  const open = (a: ActivitySummary) => {
    if (a.type === 'regular') navigation.navigate('Sheet', { strandId, activityId: a.id });
    else if (a.type === 'feedback') navigation.navigate('Feedback', { strandId, activityId: a.id });
    else Alert.alert(strings.strand.unknown);
  };
  const row = (a: ActivitySummary) => (
    <Row key={a.id} title={a.name} testID="game-row" onPress={() => open(a)}
      detail={[a.type === 'feedback' && strings.strand.feedback, a.finished ? strings.strand.finished : strings.strand.inProgress, dateText(a.createdAt)].filter(Boolean).join(' · ')} />
  );
  const kept = data.activities.filter(a => !a.removed);
  const removed = data.activities.filter(a => a.removed);
  return (
    <>
      <StatusBanner strandId={strandId} />
      {data.waiting.includes(data.me) ? <Banner text={strings.members.waitingNote} /> : null}
      <Page footer={isManager
        ? <Button label={strings.strand.newGame} onPress={() => navigation.navigate('NewGame', { strandId })} testID="new-game" />
        : gone ? null : <Txt tone="small" muted center>{strings.strand.managersCreate(listNames(managerNames))}</Txt>}
      >
        <Row title={strings.strand.members} detail={listNames(data.players.filter(p => data.members.includes(p.id)).map(p => p.name))}
          right={String(data.members.length)} onPress={() => navigation.navigate('Members', { strandId })} testID="open-members" />
        {model.canInvite(strandId) ? <Button label={strings.strand.invite} kind="secondary" onPress={() => navigation.navigate('Invite', { strandId })} testID="open-invite" /> : null}
        {data.members.length === 1 ? <Txt muted>{strings.strand.onlyYou}</Txt> : null}
        <Txt tone="heading">{strings.strand.games}</Txt>
        {kept.length ? kept.map(row) : <Txt muted>{strings.strand.noGames}</Txt>}
        {removed.length ? (
          <Button kind="plain" label={showRemoved ? strings.strand.hideRemoved : strings.strand.showRemoved(removed.length)} onPress={() => setShowRemoved(!showRemoved)} />
        ) : null}
        {showRemoved ? removed.map(row) : null}
        <Button label={strings.strand.leave} kind="plain" busy={leaving} onPress={() => { void leave(); }} testID="leave-strand" />
      </Page>
    </>
  );
}
