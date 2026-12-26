import { type Cell, type Column, scoreKey, type Sheet } from '@score/core';
import { strings } from '@score/resources';
import React, { useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useColors } from '../ui';

const ROUND_WIDTH = 40;
const MIN_COLUMN = 78;
const EDGE = 12;

interface Props {
  sheet: Sheet;
  activityId: string;
  /** Whose device it is: this column stays in view. */
  memberKey: string;
  unsent: ReadonlySet<string>;
  onPress: (column: Column, cell: Cell) => void;
}

/** Players across and rounds down. The names, totals and ranks stay at the top, and one's own column at the left. */
export function Grid({ sheet, activityId, memberKey, unsent, onPress }: Props) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const header = useRef<ScrollViewInstance>(null);
  const rows = useRef<ScrollViewInstance>(null);
  const scale = Math.min(Math.max(fontScale, 1), 1.6);

  const me = sheet.columns.find(column => column.player.id === memberKey);
  // The stand-ins kept here come next to one's own column.
  const others = sheet.columns.filter(column => column !== me).sort((a, b) => Number(b.mine) - Number(a.mine));
  const roundWidth = ROUND_WIDTH * scale;
  const columnWidth = Math.max(MIN_COLUMN * scale, (width - 2 * EDGE - roundWidth) / Math.max(sheet.columns.length, 1));
  const rowHeight = 48 * scale;
  const last = Math.max(sheet.rounds.length, ...sheet.columns.map(column => column.next?.round ?? 0));
  const rounds = Array.from({ length: last }, (_, i) => i + 1);
  const cellAt = (column: Column, round: number): Cell | null =>
    column.cells[round - 1] ?? (column.next?.round === round ? column.next : null);

  const heading = (column: Column) => (
    <View
      key={column.player.id}
      accessible
      accessibilityLabel={[
        column === me ? `${column.player.name}, ${strings.sheet.cell.you}` : column.player.name, `${strings.sheet.total} ${column.total}`,
        column.rank === null ? '' : strings.sheet.rank(column.rank), column.suspended ? strings.sheet.suspended : '',
        column.missing === 'strong' ? strings.sheet.cell.missingEarlier : column.missing === 'mild' ? strings.sheet.cell.missing : '',
      ].filter(Boolean).join(', ')}
      style={[styles.heading, { width: columnWidth, borderColor: c.border, backgroundColor: column.mine ? c.mine : c.surface }]}
    >
      <Text numberOfLines={1} maxFontSizeMultiplier={1.6} style={[styles.name, { color: c.text }]}>{column.player.name}</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.6} adjustsFontSizeToFit style={[styles.total, { color: c.text }]}>{column.total}</Text>
      <View style={styles.marks}>
        <Text maxFontSizeMultiplier={1.6} style={[styles.rank, { color: column.rank === 1 ? c.accent : c.textMuted }]}>
          {column.suspended ? strings.sheet.suspended : column.rank === null ? ' ' : strings.sheet.rank(column.rank)}
        </Text>
        {column.missing === 'strong' ? <Text maxFontSizeMultiplier={1.6} style={[styles.flag, { color: c.onStrong, backgroundColor: c.strong }]}>!</Text> : null}
        {column.missing === 'mild' ? <Text maxFontSizeMultiplier={1.6} style={[styles.flag, { color: c.text, backgroundColor: c.mild }]}>…</Text> : null}
      </View>
    </View>
  );

  const box = (column: Column, round: number) => {
    const cell = cellAt(column, round);
    const size = { width: columnWidth, height: rowHeight, borderColor: c.border, backgroundColor: column.mine ? c.mine : c.surface };
    if (!cell) return <View key={round} style={[styles.cell, size]} />;
    const waiting = unsent.has(scoreKey(activityId, column.player.id, round));
    const scored = cell.points !== null;
    const label = [
      `${column.player.name}, ${strings.sheet.round(round)}`,
      scored ? String(cell.points) : cell.missing === 'strong' ? strings.sheet.cell.missingEarlier : cell.missing === 'mild' ? strings.sheet.cell.missing : strings.sheet.cell.blank,
      cell.edited ? strings.sheet.cell.edited : '', cell.verifiedBy.length ? strings.sheet.cell.verified : '', cell.photos ? strings.sheet.cell.photo : '', waiting ? strings.sheet.cell.unsent : '',
    ].filter(Boolean).join(', ');
    const useful = scored || cell.canEnter || cell.revision > 0;
    return (
      <Pressable
        key={round}
        accessibilityRole={useful ? 'button' : undefined}
        accessibilityLabel={label}
        accessibilityHint={!scored && cell.canEnter ? strings.sheet.cell.enter : undefined}
        disabled={!useful}
        onPress={() => onPress(column, cell)}
        testID={`cell-${column.player.name}-${round}`}
        style={({ pressed }) => [
          styles.cell, size,
          cell.missing === 'mild' && { backgroundColor: c.mild },
          cell.missing === 'strong' && { backgroundColor: c.strong },
          pressed && styles.pressed,
        ]}
      >
        {scored ? (
          <Text maxFontSizeMultiplier={1.6} numberOfLines={1} adjustsFontSizeToFit style={[styles.points, { color: c.text }]}>{cell.points}</Text>
        ) : cell.missing === 'strong' ? <Text maxFontSizeMultiplier={1.6} style={[styles.points, { color: c.onStrong }]}>!</Text>
          : cell.canEnter ? <Text maxFontSizeMultiplier={1.6} style={[styles.points, { color: cell.missing === 'mild' ? c.text : c.accent }]}>+</Text>
            : cell.missing === 'mild' ? <Text maxFontSizeMultiplier={1.6} style={[styles.points, { color: c.text }]}>…</Text> : null}
        <View style={styles.corner}>
          {waiting ? <Text style={[styles.mark, { color: c.textMuted }]}>↑</Text> : null}
          {scored && cell.photos ? <Text style={[styles.mark, { color: c.textMuted }]}>▣</Text> : null}
          {scored && cell.edited ? <Text style={[styles.mark, { color: c.textMuted }]}>✎</Text> : null}
          {cell.verifiedBy.length ? <Text style={[styles.mark, { color: c.success }]}>✓</Text> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.fill}>
      <View style={[styles.row, styles.edge]}>
        <View style={[styles.corner0, { width: roundWidth }]}>
          <Text maxFontSizeMultiplier={1.6} style={[styles.roundText, { color: c.textMuted }]}>{strings.sheet.roundShort}</Text>
        </View>
        {me ? heading(me) : null}
        <ScrollView ref={header} horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} style={styles.fill}>
          {others.map(heading)}
        </ScrollView>
      </View>
      <ScrollView ref={rows} style={styles.fill} onContentSizeChange={() => rows.current?.scrollToEnd({ animated: false })} testID="sheet-rows">
        <View style={[styles.row, styles.edge]}>
          <View style={{ width: roundWidth }}>
            {rounds.map(round => (
              <View key={round} style={[styles.round, { height: rowHeight }]}>
                <Text maxFontSizeMultiplier={1.6} style={[styles.roundText, { color: c.textMuted }]}>{round}</Text>
              </View>
            ))}
          </View>
          {me ? <View>{rounds.map(round => box(me, round))}</View> : null}
          <ScrollView horizontal style={styles.fill} scrollEventThrottle={16} onScroll={e => header.current?.scrollTo({ x: e.nativeEvent.contentOffset.x, animated: false })}>
            {others.map(column => <View key={column.player.id}>{rounds.map(round => box(column, round))}</View>)}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  edge: { paddingHorizontal: EDGE },
  heading: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  total: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  marks: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 20 },
  rank: { fontSize: 14, fontWeight: '700' },
  flag: { fontSize: 13, fontWeight: '900', minWidth: 20, textAlign: 'center', borderRadius: 10, overflow: 'hidden' },
  corner0: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 8 },
  round: { alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: 14, fontVariant: ['tabular-nums'] },
  cell: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  points: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  corner: { position: 'absolute', right: 4, top: 2, flexDirection: 'row', gap: 2 },
  mark: { fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
