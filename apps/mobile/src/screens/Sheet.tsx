import { blanksToFill, type Cell, type Column, latestEvent, scoreKey } from '@score/core';
import { strings } from '@score/resources';
import React, { useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirm, report, useGame, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Grid } from '../sheet/Grid';
import { Keypad } from '../sheet/Keypad';
import { Popup } from '../sheet/Popup';
import { ScoreDetails } from '../sheet/ScoreDetails';
import { StatusBanner } from '../StatusBanner';
import { Banner, Busy, Button, Page, Txt, useColors } from '../ui';

type Open = { kind: 'enter' | 'details'; playerId: string; round: number } | { kind: 'menu' } | null;

const firstBlank = (column: Column): Cell | null => column.cells.find(c => c.blank && c.canEnter) ?? column.next;
const cellOf = (column: Column, round: number): Cell | null =>
  column.cells[round - 1] ?? (column.next?.round === round ? column.next : null);

export function Sheet({ navigation, route }: ScreenProps<'Sheet'>) {
  const { strandId, activityId } = route.params;
  const model = useModel();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { game, reload } = useGame(strandId, activityId);
  const [open, setOpen] = useState<Open>(null);
  const strand = model.strand(strandId);
  const unsent = model.unsent(strandId).scores;

  useLayoutEffect(() => navigation.setOptions({
    title: game?.name ?? '',
    headerRight: () => (game ? (
      <Pressable accessibilityRole="button" accessibilityLabel={strings.sheet.menu} hitSlop={14} onPress={() => setOpen({ kind: 'menu' })} testID="game-menu">
        <Txt color={c.accent} style={styles.dots}>⋯</Txt>
      </Pressable>
    ) : null),
  }), [navigation, game, c]);

  if (game === null) return <Page><Txt>{strings.sheet.gone}</Txt></Page>;
  if (!game || !strand) return <><StatusBanner strandId={strandId} /><Page><Busy text={strings.strands.opening} /></Page></>;

  const { sheet, activity } = game;
  const { settings } = activity;
  const mine = sheet.columns.filter(column => column.mine).sort((a, b) => Number(a.isStandIn) - Number(b.isStandIn));
  const nameOf = (key: string) => activity.players.find(p => p.id === key)?.name ?? strings.members.noName;
  const reached = sheet.columns.filter(column => column.targetReached);
  // The oldest blank among the players kept here. One's own comes first in the same round.
  const next = mine.filter(column => !column.suspended)
    .flatMap(column => { const cell = firstBlank(column); return cell ? [{ column, cell }] : []; })
    .sort((a, b) => a.cell.round - b.cell.round)[0];

  const press = (column: Column, cell: Cell) =>
    setOpen({ kind: cell.points === null && cell.revision === 0 ? 'enter' : 'details', playerId: column.player.id, round: cell.round });

  const save = async (column: Column, round: number, points: number) => {
    if (!report(await strand.setScore(activityId, column.player.id, round, points))) return;
    // Entering a score is taken as coming back.
    if (column.suspended) report(await strand.setParticipation(activityId, column.player.id, false));
    // Someone who keeps several players goes straight on to the next one's score for the round.
    const following = mine.slice(mine.indexOf(column) + 1).find(other => !other.suspended && firstBlank(other)?.round === round);
    setOpen(following ? { kind: 'enter', playerId: following.player.id, round } : null);
    await reload();
  };

  const setFinished = async (finished: boolean) => {
    setOpen(null);
    if (finished && !(await confirm(strings.sheet.finish, strings.sheet.finishBody, strings.sheet.finish))) return;
    report(await (finished ? strand.finish(activityId) : strand.reopen(activityId)));
    await reload();
  };
  const fill = async (column: Column) => {
    setOpen(null);
    const blanks = blanksToFill(sheet, column.player.id).length;
    if (!(await confirm(strings.sheet.fill, strings.sheet.fillBody(blanks, column.player.name), strings.sheet.fillConfirm))) return;
    report(await strand.fillBlanks(activityId, column.player.id));
    await reload();
  };
  const setRemoved = async (removed: boolean) => {
    setOpen(null);
    const keptBy = (await strand.activities()).find(a => a.id === activityId)?.keptBy ?? [];
    const last = removed && keptBy.every(key => key === strand.memberKey);
    if (removed) {
      const others = strings.sheet.stillKept(keptBy.filter(key => key !== strand.memberKey).map(nameOf).join(', '));
      const body = last ? strings.sheet.lastRemove : `${strings.sheet.removeBody} ${others}`;
      if (!(await confirm(strings.sheet.remove, body, last ? strings.sheet.deleteConfirm : strings.sheet.remove, last))) return;
    }
    if (!report(await strand.setRemoved(activityId, removed))) return;
    if (last) report(await strand.purge(activityId));
    if (removed) navigation.goBack();
    else await reload();
  };

  const popup = () => {
    if (!open) return null;
    if (open.kind === 'menu') {
      const item = (label: string, onPress: () => void, testID?: string) => <Button key={label} label={label} kind="secondary" onPress={onPress} testID={testID} />;
      const isMember = activity.memberKeys.includes(strand.memberKey);
      return (
        <Popup title={game.name} onClose={() => setOpen(null)}>
          <Txt muted>{settings.win === 'high' ? strings.sheet.highWins : settings.win === 'low' ? strings.sheet.lowWins : strings.sheet.noWinner}</Txt>
          {item(strings.sheet.players, () => { setOpen(null); navigation.navigate('Players', { strandId, activityId }); }, 'menu-players')}
          {game.mine ? item(strings.sheet.edit, () => { setOpen(null); navigation.navigate('NewGame', { strandId, activityId }); }, 'menu-edit') : null}
          {mine.filter(column => blanksToFill(sheet, column.player.id).length)
            .map(column => <Button key={column.player.id} label={`${strings.sheet.fill}${mine.length > 1 ? ` (${column.player.name})` : ''}`} kind="secondary" onPress={() => { void fill(column); }} testID="menu-fill" />)}
          {isMember ? item(sheet.finished ? strings.sheet.reopen : strings.sheet.finish, () => { void setFinished(!sheet.finished); }, 'menu-finish') : null}
          {isMember ? item(game.removed ? strings.sheet.restore : strings.sheet.remove, () => { void setRemoved(!game.removed); }, 'menu-remove') : null}
        </Popup>
      );
    }
    const column = sheet.columns.find(x => x.player.id === open.playerId);
    const cell = column && cellOf(column, open.round);
    if (!column || !cell) return null;
    if (open.kind === 'enter') {
      return (
        <Keypad key={`${open.playerId}/${open.round}`} title={strings.entry.title(column.player.name, open.round)} points={cell.points}
          totalWithout={column.total - (cell.points ?? 0)} onSave={points => save(column, open.round, points)} onClose={() => setOpen(null)} />
      );
    }
    return (
      <ScoreDetails game={game} strand={strand} column={column} cell={cell} memberKey={strand.memberKey} unsent={unsent.has(scoreKey(activityId, column.player.id, cell.round))}
        onEdit={() => setOpen({ ...open, kind: 'enter' })}
        onAddPhoto={() => {
          setOpen(null);
          navigation.navigate('Photo', { strandId, activityId, playerId: column.player.id, round: cell.round, revision: cell.revision });
        }}
        onClear={async () => {
          if (!(await confirm(strings.score.clear, strings.score.clearBody, strings.score.clear, true))) return;
          if (report(await strand.setScore(activityId, column.player.id, cell.round, null))) setOpen(null);
          await reload();
        }}
        onVerify={async confirmed => {
          report(await strand.setVerified(activityId, column.player.id, cell.round, cell.revision, confirmed));
          await reload();
        }}
        onClose={() => setOpen(null)} />
    );
  };

  const finish = latestEvent(activity.events);
  const blank = !sheet.rounds.length;
  return (
    <View style={[styles.fill, { backgroundColor: c.background }]}>
      <StatusBanner strandId={strandId} />
      {sheet.finished && finish ? <Banner text={strings.sheet.finishedBy(nameOf(finish.memberKey))} /> : null}
      {!sheet.finished && settings.target !== undefined ? reached.map(column => (
        <Banner key={column.player.id} text={strings.sheet.target(column.player.name, settings.target!)} />
      )) : null}
      {blank ? <View style={styles.empty}><Txt muted center>{sheet.finished ? strings.sheet.emptyFinished : strings.sheet.empty}</Txt></View> : null}
      <Grid sheet={sheet} activityId={activityId} memberKey={strand.memberKey} unsent={unsent} onPress={press} />
      <View style={[styles.foot, { paddingBottom: 12 + insets.bottom, borderColor: c.border }]}>
        <View style={styles.facts}>
          <Txt tone="small" muted>{sheet.averageTotal === null ? '' : strings.sheet.average(String(Math.round(sheet.averageTotal * 10) / 10))}</Txt>
          {sheet.hidden.length ? (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => navigation.navigate('Players', { strandId, activityId })}>
              <Txt tone="small" color={c.accent}>{strings.sheet.hidden(sheet.hidden.length)}</Txt>
            </Pressable>
          ) : null}
        </View>
        {next ? (
          <Button testID="enter-next" onPress={() => press(next.column, next.cell)}
            label={next.column.isStandIn ? strings.sheet.enterFor(next.column.player.name, next.cell.round) : strings.sheet.enter(next.cell.round)} />
        ) : null}
      </View>
      {popup()}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dots: { fontSize: 26, fontWeight: '700' },
  empty: { padding: 20 },
  foot: { paddingHorizontal: 16, paddingTop: 10, gap: 8, borderTopWidth: StyleSheet.hairlineWidth },
  facts: { flexDirection: 'row', justifyContent: 'space-between' },
});
