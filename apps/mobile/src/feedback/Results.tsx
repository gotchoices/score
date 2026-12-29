import type { TopicView } from '@score/core';
import { answerLabels, leanText, strings } from '@score/resources';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt, useColors } from '../ui';

const t = strings.feedback;

/** A topic's results, large enough to read from standing height. */
export function Results({ view, minimum }: { view: TopicView; minimum: number }) {
  const c = useColors();
  const { topic, results, count, tally, lean, hands } = view;
  if (topic.kind === 'hand') {
    return (
      <View style={styles.stack}>
        <Txt style={styles.big}>{t.handsUp(count)}</Txt>
        {hands.map(hand => (
          <View key={hand.key} style={[styles.hand, { borderColor: c.border }]} accessible testID="hand">
            <Txt style={styles.bold}>✋ {topic.anonymous ? t.noName : hand.name ?? strings.members.noName}</Txt>
            {hand.comment ? <Txt>{hand.comment}</Txt> : null}
          </View>
        ))}
      </View>
    );
  }
  if (results === 'answer-first') return <Txt muted>{t.answerFirst}</Txt>;
  if (results === 'too-few') return <Txt muted testID="too-few">{t.tooFew(count, minimum)}</Txt>;
  if (!count) return <Txt muted>{t.count(0)}</Txt>;

  if (topic.kind === 'rating') {
    const named = tally.flatMap(x => x.names.map(name => `${name} ${x.value + 1}`));
    return (
      <View style={styles.stack}>
        <Txt testID="average"><Txt style={styles.big}>{t.average(view.average!)}</Txt> {t.outOf(tally.length)}</Txt>
        <Txt tone="small" muted>{t.scoredBy(count)}{named.length ? `: ${named.join(', ')}` : ''}</Txt>
      </View>
    );
  }
  const labels = answerLabels(topic, tally.length);
  if (topic.kind === 'scale') {
    const most = Math.max(...tally.map(x => x.count));
    return (
      <View style={styles.stack}>
        <Txt style={styles.big} testID="lean">{leanText(topic, lean!)}</Txt>
        <View style={styles.bars}>
          {tally.map(x => (
            <View key={x.value} style={styles.slot} accessible accessibilityLabel={`${labels[x.value]}: ${x.count}`}>
              <Txt tone="small" muted center>{x.count || ''}</Txt>
              <View style={{ height: 4 + 56 * (x.count / most), backgroundColor: x.count ? c.accent : c.border, borderRadius: 4 }} />
            </View>
          ))}
        </View>
        <View style={styles.ends}>
          <Txt tone="small" muted style={styles.shrink}>{topic.settings.low ?? ''}</Txt>
          <Txt tone="small" muted style={[styles.shrink, styles.right]}>{topic.settings.high ?? ''}</Txt>
        </View>
        <Txt tone="small" muted>{t.count(count)}</Txt>
      </View>
    );
  }
  return (
    <View style={styles.stack}>
      {tally.map(x => (
        <View key={x.value} style={styles.tally} accessible testID={`tally-${x.value}`}
          accessibilityLabel={`${labels[x.value]}: ${x.count}${x.names.length ? `. ${x.names.join(', ')}` : ''}`}>
          <View style={styles.ends}>
            <Txt style={[styles.shrink, styles.bold]}>{labels[x.value] ?? ''}</Txt>
            <Txt style={styles.big}>{x.count}</Txt>
          </View>
          <View style={[styles.track, { backgroundColor: c.border }]}>
            <View style={[styles.track, { width: `${(100 * x.count) / count}%`, backgroundColor: c.accent }]} />
          </View>
          {x.names.length ? <Txt tone="small" muted>{x.names.join(', ')}</Txt> : null}
        </View>
      ))}
      <Txt tone="small" muted>{t.count(count)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  big: { fontSize: 24, fontWeight: '700' },
  bold: { fontWeight: '600' },
  hand: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10, gap: 4 },
  bars: { flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 84 },
  slot: { flex: 1, gap: 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  shrink: { flexShrink: 1 },
  right: { textAlign: 'right' },
  tally: { gap: 4 },
  track: { height: 10, borderRadius: 5 },
});
