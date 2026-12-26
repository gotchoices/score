import { strings } from '@score/resources';
import React, { useState } from 'react';
import { report, useGame, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Field, Page, Row, Txt } from '../ui';

export function Players({ route }: ScreenProps<'Players'>) {
  const { strandId, activityId } = route.params;
  const model = useModel();
  const { game, reload } = useGame(strandId, activityId);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const strand = model.strand(strandId);
  if (!game || !strand) return <Page>{null}</Page>;
  const { sheet, activity } = game;
  const hidden = model.hidden(activityId);
  const nameOf = (id: string) => activity.players.find(p => p.id === id)?.name ?? strings.members.noName;

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try { await work(); } finally { setBusy(false); }
    await reload();
  };
  const setSuspended = (id: string, suspended: boolean) => act(async () => report(await strand.setParticipation(activityId, id, suspended)));
  const setHidden = (ids: string[]) => act(() => model.setHidden(activityId, ids));
  const addStandIn = () => act(async () => {
    const added = await strand.addStandIn(name);
    if (!report(added) || !added.ok) return;
    if (report(await strand.setParticipation(activityId, added.value, false))) setName('');
  });

  return (
    <Page>
      {sheet.columns.map(column => {
        const { player } = column;
        const keptBy = column.isStandIn ? strings.players.keptBy(nameOf(player.keeperKey)) : undefined;
        return (
          <Row key={player.id} title={player.name} highlight={column.mine} right={column.suspended ? strings.sheet.suspended : undefined} detail={keptBy}>
            {column.mine && !sheet.finished ? (
              <Button label={column.suspended ? strings.players.resume : strings.players.suspend} kind="secondary" disabled={busy}
                onPress={() => { void setSuspended(player.id, !column.suspended); }} testID={`suspend-${player.name}`} />
            ) : null}
            {!column.mine ? <Button label={strings.players.hide} kind="plain" disabled={busy} onPress={() => { void setHidden([...hidden, player.id]); }} /> : null}
          </Row>
        );
      })}
      {!sheet.finished ? <Txt tone="small" muted>{strings.players.awayNote}</Txt> : null}
      {sheet.hidden.length ? <Txt tone="heading">{strings.sheet.hidden(sheet.hidden.length)}</Txt> : null}
      {sheet.hidden.map(player => (
        <Row key={player.id} title={player.name}>
          <Button label={strings.players.show} kind="secondary" disabled={busy} onPress={() => { void setHidden(hidden.filter(id => id !== player.id)); }} />
        </Row>
      ))}
      {sheet.hidden.length ? <Txt tone="small" muted>{strings.players.hiddenNote}</Txt> : null}
      {!sheet.finished ? (
        <>
          <Txt tone="heading">{strings.players.addStandIn}</Txt>
          {sheet.availableStandIns.map(player => (
            <Button key={player.id} label={strings.players.existing(player.name)} kind="secondary" disabled={busy} onPress={() => { void setSuspended(player.id, false); }} />
          ))}
          <Field label={strings.players.standInName} note={strings.players.standInNote} value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" testID="stand-in-name" />
          <Button label={strings.players.add} busy={busy} disabled={!name.trim()} onPress={() => { void addStandIn(); }} testID="add-stand-in" />
        </>
      ) : null}
    </Page>
  );
}
