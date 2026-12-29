import { answerCount, type TopicView } from '@score/core';
import { answerLabels, strings } from '@score/resources';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { confirm } from '../model';
import { Popup } from '../sheet/Popup';
import { Button, Field, Txt, useColors } from '../ui';

const t = strings.feedback;
const timeText = (iso: string): string => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Gives or changes this person's answer, and says whether it still counts. */
export function Answering({ view, unsent, onAnswer }: {
  view: TopicView; unsent: boolean; onAnswer: (value: number, comment?: string) => Promise<unknown>;
}) {
  const c = useColors();
  /** The answer being saved, which can take seconds on an old phone. It shows as chosen meanwhile. */
  const [saving, setSaving] = useState<number | null>(null);
  const busy = saving !== null;
  const [raising, setRaising] = useState(false);
  const [comment, setComment] = useState('');
  const { topic, mine, canAnswer } = view;
  const size = answerCount(topic);
  const labels = answerLabels(topic, size);
  const chosen = saving ?? (mine?.counts ? mine.value : null);

  const send = async (value: number, text?: string) => {
    if (busy) return;
    if (topic.oneTime && !(await confirm(t.final, t.finalBody(labels[value] ?? ''), t.give))) return;
    setSaving(value);
    try { await onAnswer(value, text); } finally { setSaving(null); }
  };
  const pending = unsent ? <Txt tone="small" muted>↑ {t.unsent}</Txt> : null;

  if (topic.kind === 'hand') {
    if (!canAnswer) return null;
    const up = chosen === 1;
    return (
      <>
        <Button label={up ? t.lower : t.raise} kind={up ? 'secondary' : 'primary'} busy={busy} testID="hand-button"
          onPress={() => { if (!up && topic.settings.comments) setRaising(true); else void send(up ? 0 : 1); }} />
        {pending}
        {raising ? (
          <Popup title={topic.prompt} onClose={() => setRaising(false)}>
            <Field label={t.comment} note={topic.anonymous ? t.commentNote : undefined} value={comment} onChangeText={setComment} maxLength={500} multiline testID="hand-comment" />
            <Button label={t.raise} busy={busy} testID="hand-raise" onPress={() => { void send(1, comment).then(() => { setRaising(false); setComment(''); }); }} />
          </Popup>
        ) : null}
      </>
    );
  }
  if (!canAnswer) return mine ? <><Txt style={styles.bold} testID="my-answer">{t.yours(labels[mine.value] ?? '')}</Txt>{pending}</> : null;

  const across = topic.kind === 'scale' || topic.kind === 'yesno' || topic.kind === 'rating';
  // Ten numbers don't fit across a phone, so they take two lines of five.
  const numbered = topic.kind === 'scale' || topic.kind === 'rating';
  return (
    <View style={styles.stack}>
      <View style={across ? [styles.across, topic.kind === 'rating' && styles.wrap] : styles.down} accessibilityRole="radiogroup" accessibilityLabel={t.yourAnswer}>
        {labels.map((label, value) => {
          const on = chosen === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on, disabled: busy }} disabled={busy}
              onPress={() => { void send(value); }} testID={`answer-${value}`}
              style={({ pressed }) => [styles.option, across && (topic.kind === 'rating' ? styles.fifth : styles.fill), { borderColor: c.accent, backgroundColor: on ? c.accent : c.surface, opacity: pressed || busy ? 0.7 : 1 }]}>
              <Txt center color={on ? c.onAccent : c.text} style={styles.bold}>{numbered ? String(value + 1) : label}</Txt>
            </Pressable>
          );
        })}
      </View>
      {topic.kind === 'scale' ? (
        <View style={styles.ends}>
          <Txt tone="small" style={styles.shrink}>{topic.settings.low ?? ''}</Txt>
          <Txt tone="small" style={[styles.shrink, styles.right]}>{topic.settings.high ?? ''}</Txt>
        </View>
      ) : null}
      {mine && !mine.counts ? <Txt tone="small" testID="faded">{t.faded}</Txt> : mine?.until ? <Txt tone="small" muted>{t.until(timeText(mine.until))}</Txt> : null}
      {pending}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  across: { flexDirection: 'row', gap: 8 },
  wrap: { flexWrap: 'wrap' },
  fifth: { flexGrow: 1, flexBasis: '17%' },
  down: { gap: 8 },
  fill: { flex: 1 },
  option: { minHeight: 50, borderWidth: 1, borderRadius: 12, padding: 10, justifyContent: 'center' },
  bold: { fontWeight: '600' },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  shrink: { flexShrink: 1 },
  right: { textAlign: 'right' },
});
