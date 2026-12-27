import { MIN_ANONYMOUS, type TopicView } from '@score/core';
import { strings } from '@score/resources';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button, Txt, useColors } from '../ui';
import { Answering } from './Answering';
import { Results } from './Results';

const t = strings.feedback;

/** One topic. Its creator sees the results first, and everyone else is asked first. */
export function TopicCard({ view, mine, unsent, onAnswer, onManage }: {
  view: TopicView; mine: boolean; unsent: boolean; onAnswer: (value: number, comment?: string) => Promise<unknown>; onManage: () => void;
}) {
  const c = useColors();
  const { topic } = view;
  const [joining, setJoining] = useState(false);
  const answering = <Answering view={view} unsent={unsent} onAnswer={onAnswer} />;
  const results = <Results view={view} minimum={MIN_ANONYMOUS} />;
  const note = !topic.anonymous ? t.namedNote : topic.kind === 'hand' ? `${t.anonymousNote} ${t.anonymousHand}` : t.anonymousNote;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]} testID={`topic-${topic.position}`}>
      <Txt tone="heading" style={styles.prompt}>{topic.prompt}</Txt>
      <Txt tone="small" muted>
        {[topic.isOpen ? null : t.closed, topic.anonymous ? t.anonymous : t.named, topic.kind === 'hand' ? null : topic.oneTime ? t.oneTime : t.continuous].filter(Boolean).join(' · ')}
      </Txt>
      {topic.settings.reworded ? <Txt tone="small" muted>{t.reworded}</Txt> : null}
      {topic.kind === null ? <Txt>{strings.strand.unknown}</Txt> : mine ? (
        <>
          {results}
          {joining || view.mine ? answering : view.canAnswer ? <Button kind="plain" label={t.alsoAnswer} onPress={() => setJoining(true)} testID="also-answer" /> : null}
          <Button kind="secondary" label={t.manage} onPress={onManage} testID={`manage-${topic.position}`} />
        </>
      ) : (
        <>
          {view.canAnswer ? <Txt tone="small">{note}</Txt> : null}
          {answering}
          {results}
          {topic.anonymous && view.canAnswer ? (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => Alert.alert(t.anonymousTitle, t.anonymousBody)}>
              <Txt tone="small" color={c.accent}>{t.whyAnonymous}</Txt>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 16, gap: 12 },
  prompt: { marginTop: 0, fontSize: 20 },
});
