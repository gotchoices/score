import { strings } from '@score/resources';
import React, { useState } from 'react';
import { confirm, report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Field, Page, Row, Txt } from '../ui';

export function Members({ route }: ScreenProps<'Members'>) {
  const { strandId } = route.params;
  const model = useModel();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { data, reload } = useStrandData(strandId, async strand => {
    const [players, members, managers, waiting] = await Promise.all([
      strand.players(), strand.memberKeys(), strand.managerKeys(), strand.waitingManagers(),
    ]);
    return { players, members, managers, waiting, me: strand.memberKey };
  });
  if (!data) return <Page>{null}</Page>;
  const nameOf = (key: string) => data.players.find(p => p.id === key)?.name || strings.members.noName;
  const members = [...data.members].sort((a, b) => Number(b === data.me) - Number(a === data.me) || nameOf(a).localeCompare(nameOf(b)));
  const manage = data.managers.includes(data.me);
  const change = async (key: string, title: string, body: string, act: () => ReturnType<typeof model.makeManager>, destructive = false) => {
    if (!(await confirm(title, body, title, destructive))) return;
    setBusy(key);
    report(await act());
    setBusy(null);
    await reload();
  };
  const rename = async () => {
    const result = await model.strand(strandId)?.setPlayerName(renaming ?? '');
    if (result && report(result)) setRenaming(null);
    await reload();
  };
  return (
    <Page>
      {members.map(key => {
        const isManager = data.managers.includes(key);
        const me = key === data.me;
        return (
          <Row key={key} title={me ? `${nameOf(key)} (${strings.members.you})` : nameOf(key)} highlight={me}
            detail={data.waiting.includes(key) ? strings.members.waiting : undefined} right={isManager ? strings.members.manager : undefined}>
            {me && renaming === null ? <Button label={strings.members.rename} kind="plain" onPress={() => setRenaming(nameOf(key))} /> : null}
            {me && renaming !== null ? (
              <>
                <Field label={strings.join.nameLabel} value={renaming} onChangeText={setRenaming} maxLength={40} autoFocus testID="rename" />
                <Button label={strings.common.save} disabled={!renaming.trim()} onPress={() => { void rename(); }} />
              </>
            ) : null}
            {manage && !me && !isManager ? (
              <>
                <Button label={strings.members.makeManager} kind="secondary" busy={busy === key} disabled={busy !== null}
                  onPress={() => { void change(key, strings.members.makeManager, strings.members.makeManagerBody(nameOf(key)), () => model.makeManager(strandId, key)); }} />
                <Button label={strings.members.remove} kind="danger" disabled={busy !== null}
                  onPress={() => { void change(key, strings.members.remove, strings.members.removeBody(nameOf(key)), () => model.removeMember(strandId, key), true); }} />
              </>
            ) : null}
          </Row>
        );
      })}
      {data.players.filter(p => p.id !== p.keeperKey || !data.members.includes(p.id)).map(p => (
        <Row key={p.id} title={p.name} detail={p.id === p.keeperKey ? strings.members.left : strings.members.standIn(nameOf(p.keeperKey))} />
      ))}
      <Txt tone="small" muted>{strings.settings.privacyBody}</Txt>
    </Page>
  );
}
