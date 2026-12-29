import { type EntryView, MIN_ANONYMOUS, type TopicView } from '@score/core';
import { strings } from '@score/resources';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Txt, useColors } from '../ui';
import { Answering } from './Answering';
import { Results } from './Results';

const t = strings.feedback;

/** One entry of a contest, with every question about it. */
export function EntryCard({ entry, mine, unsent, onAnswer, onManage }: {
  entry: EntryView; mine: boolean; unsent: ReadonlySet<string>; onAnswer: (view: TopicView, value: number) => Promise<unknown>; onManage: () => void;
}) {
  const c = useColors();
  const [joining, setJoining] = useState(false);
  const first = entry.topics[0]!.topic;
  const canScore = entry.topics.some(v => v.canAnswer);
  const scoring = !mine || joining || entry.topics.some(v => v.mine);
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]} testID={`entry-${entry.name}`}>
      <Txt tone="heading" style={styles.name}>{entry.name}</Txt>
      <Txt tone="small" muted>{[entry.isOpen ? null : t.closed, first.anonymous ? t.anonymous : t.named, first.oneTime ? t.oneTime : t.continuous].filter(Boolean).join(' · ')}</Txt>
      {first.settings.reworded ? <Txt tone="small" muted>{t.reworded}</Txt> : null}
      {entry.average !== null ? (
        <View accessible style={styles.stack} testID="entry-average">
          <Txt><Txt style={styles.big}>{t.average(entry.average)}</Txt> {t.outOf(entry.top)}</Txt>
          <Txt tone="small" muted>{t.scoredBy(entry.count)}</Txt>
        </View>
      ) : <Txt muted>{entry.results === 'answer-first' ? t.waitingAnswer : entry.results === 'too-few' ? t.waitingMore(MIN_ANONYMOUS) : t.scoredBy(entry.count)}</Txt>}
      {scoring && canScore ? <Txt tone="small">{first.anonymous ? t.anonymousNote : t.namedNote}</Txt> : null}
      {entry.topics.map(view => (
        <View key={view.topic.id} style={styles.stack} testID={`question-${view.topic.prompt}`}>
          <Txt style={styles.bold}>{view.topic.prompt}</Txt>
          {scoring ? <Answering view={view} unsent={unsent.has(view.topic.id)} onAnswer={value => onAnswer(view, value)} /> : null}
          {/* With one question, the entry's own average already says it, unless there are names to show. */}
          {view.average !== null && (entry.topics.length > 1 || !view.topic.anonymous) ? <Results view={view} minimum={MIN_ANONYMOUS} /> : null}
        </View>
      ))}
      {mine && !scoring && canScore ? <Button kind="plain" label={t.scoreMyself} onPress={() => setJoining(true)} testID="also-answer" /> : null}
      {mine ? <Button kind="secondary" label={t.manageEntry} onPress={onManage} testID={`manage-${entry.name}`} /> : null}
    </View>
  );
}

/** Everyone who has a place so far, best first. */
export function Ranking({ entries, finished }: { entries: EntryView[]; finished: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]} testID="ranking">
      <Txt tone="heading" style={styles.name}>{finished ? t.finalRanking : t.ranking}</Txt>
      {entries.map(e => (
        <View key={e.name} accessible accessibilityLabel={`${t.place(e.rank!, e.name, t.average(e.average!), e.top)}. ${t.scoredBy(e.count)}`} style={styles.place}>
          <Txt style={styles.bold}>{e.rank}</Txt>
          <View style={styles.fill}><Txt style={styles.bold}>{e.name}</Txt><Txt tone="small" muted>{t.scoredBy(e.count)}</Txt></View>
          <Txt style={styles.big}>{t.average(e.average!)}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 16, gap: 12 },
  name: { marginTop: 0, fontSize: 20 },
  stack: { gap: 6 },
  big: { fontSize: 24, fontWeight: '700' },
  bold: { fontWeight: '600' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fill: { flex: 1 },
});
