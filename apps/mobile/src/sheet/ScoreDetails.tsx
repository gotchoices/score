import { type Cell, type Column, type Game, scoreHistory, type ScoreStrand } from '@score/core';
import { strings } from '@score/resources';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, dateText, listNames, Txt } from '../ui';
import { Photos } from './Photos';
import { Popup } from './Popup';

/** One score: who vouches for it, every version of it, and what this person can do about it. */
export function ScoreDetails({ game, strand, column, cell, memberKey, unsent, onEdit, onAddPhoto, onClear, onVerify, onClose }: {
  game: Game; strand: ScoreStrand; column: Column; cell: Cell; memberKey: string; unsent: boolean;
  onEdit: () => void; onAddPhoto: () => void; onClear: () => Promise<void>; onVerify: (confirmed: boolean) => Promise<void>; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { activity } = game;
  const nameOf = (key: string) => activity.players.find(p => p.id === key)?.name ?? strings.members.noName;
  const act = (work: () => Promise<void>) => () => {
    setBusy(true);
    void work().finally(() => setBusy(false));
  };
  const versions = scoreHistory(activity.entries, activity.verifications, column.player.id, cell.round);
  const verified = cell.verifiedBy.includes(memberKey);
  const isMember = activity.memberKeys.includes(memberKey);
  const photosOf = (revision: number) => activity.proofs
    .filter(p => p.playerId === column.player.id && p.round === cell.round && p.revision === revision).map(p => p.photo);
  return (
    <Popup title={strings.entry.title(column.player.name, cell.round)} onClose={onClose}>
      <Txt tone="title" center>{cell.points ?? strings.score.cleared}</Txt>
      {unsent ? <Txt muted center>{strings.score.unsent}</Txt> : null}
      {cell.verifiedBy.length ? <Txt center>{strings.score.verifiedBy(listNames(cell.verifiedBy.map(nameOf)))}</Txt> : null}
      <Photos strand={strand} photos={photosOf(cell.revision)} size="large" />
      {cell.canEnter ? <Button label={strings.score.edit} disabled={busy} onPress={onEdit} testID="score-edit" /> : null}
      {column.mine && isMember && cell.points !== null ? <Button label={strings.score.addPhoto} kind="secondary" disabled={busy} onPress={onAddPhoto} testID="score-photo" /> : null}
      {cell.canEnter && cell.points !== null ? <Button label={strings.score.clear} kind="danger" disabled={busy} onPress={act(onClear)} testID="score-clear" /> : null}
      {!column.mine && isMember && cell.points !== null ? (
        <Button label={verified ? strings.score.unverify : strings.score.verify} kind={verified ? 'plain' : 'primary'} busy={busy} onPress={act(() => onVerify(!verified))} testID="score-verify" />
      ) : null}
      <Txt tone="heading">{strings.score.history}</Txt>
      {versions.map((version, i) => (
        <View key={version.revision}>
          <Txt>{version.points === null ? strings.score.cleared : i === 0 ? strings.score.entered(version.points) : strings.score.changed(version.points)}</Txt>
          <Txt tone="small" muted>{`${nameOf(column.player.keeperKey)} · ${dateText(version.at)}`}</Txt>
          {version.revision === cell.revision ? null : <Photos strand={strand} photos={photosOf(version.revision)} size="small" />}
          {version.verifications.map(v => (
            <Txt key={`${v.verifierKey}${v.step}`} tone="small" muted>
              {`${v.confirmed ? strings.score.verifiedStep(nameOf(v.verifierKey)) : strings.score.unverifiedStep(nameOf(v.verifierKey))} · ${dateText(v.at)}`}
            </Txt>
          ))}
        </View>
      ))}
      <Txt tone="small" muted>{strings.score.clock}</Txt>
    </Popup>
  );
}
