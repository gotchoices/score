import { strings } from '@score/resources';
import React, { useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { setFinished, setRemoved } from '../activity';
import { TopicCard } from '../feedback/TopicCard';
import { report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Popup } from '../sheet/Popup';
import { StatusBanner } from '../StatusBanner';
import { Banner, Busy, Button, Field, Page, Txt, useColors } from '../ui';

const t = strings.feedback;
type Open = { kind: 'menu' } | { kind: 'topic'; topicId: string; wording?: string } | null;

export function Feedback({ navigation, route }: ScreenProps<'Feedback'>) {
  const { strandId, activityId } = route.params;
  const model = useModel();
  const c = useColors();
  const strand = model.strand(strandId);
  const { data: activity, reload } = useStrandData(strandId, s => s.feedbackActivity(activityId));
  const [open, setOpen] = useState<Open>(null);
  const unsent = model.unsent(strandId).items;

  useLayoutEffect(() => navigation.setOptions({
    title: activity?.name ?? '',
    headerRight: () => (activity ? (
      <Pressable accessibilityRole="button" accessibilityLabel={t.menu} hitSlop={14} onPress={() => setOpen({ kind: 'menu' })} testID="feedback-menu">
        <Txt color={c.accent} style={styles.dots}>⋯</Txt>
      </Pressable>
    ) : null),
  }), [navigation, activity, c]);

  if (activity === null) return <Page><Txt>{strings.sheet.gone}</Txt></Page>;
  if (!activity || !strand) return <><StatusBanner strandId={strandId} /><Page><Busy text={strings.strands.opening} /></Page></>;

  const { topics, mine, finished, finishedBy, isMember, players } = activity;
  const nameOf = (key: string) => players.find(p => p.id === key)?.name ?? strings.members.noName;
  /** Runs a change, says so if it was refused, and closes the panel once it shows. */
  const change = async (work: ReturnType<typeof strand.feedback.setOpen>, close = true) => {
    const worked = report(await work);
    await reload();
    if (worked && close) setOpen(null);
  };

  const popup = () => {
    if (!open) return null;
    if (open.kind === 'menu') {
      return (
        <Popup title={activity.name} onClose={() => setOpen(null)}>
          {mine ? <Button label={t.rename} kind="secondary" testID="menu-rename" onPress={() => { setOpen(null); navigation.navigate('NewGame', { strandId, activityId, type: 'feedback' }); }} /> : null}
          {isMember ? <Button label={finished ? strings.sheet.reopen : strings.sheet.finish} kind="secondary" testID="menu-finish"
            onPress={() => { setOpen(null); void setFinished(strand, activityId, !finished).then(reload); }} /> : null}
          {isMember ? <Button label={activity.removed ? strings.sheet.restore : strings.sheet.remove} kind="secondary" testID="menu-remove" onPress={() => {
            setOpen(null);
            void setRemoved(strand, activityId, !activity.removed, nameOf).then(done => { if (done && !activity.removed) navigation.goBack(); else void reload(); });
          }} /> : null}
        </Popup>
      );
    }
    const index = topics.findIndex(v => v.topic.id === open.topicId);
    const topic = topics[index]?.topic;
    if (!topic) return null;
    const { wording } = open;
    if (wording !== undefined) {
      return (
        <Popup title={t.reword} onClose={() => setOpen(null)}>
          <Field label={strings.newTopic.prompt} note={t.rewordNote} value={wording} onChangeText={text => setOpen({ ...open, wording: text })} maxLength={300} multiline testID="topic-wording" />
          <Button label={strings.common.save} disabled={!wording.trim()} onPress={() => { void change(strand.feedback.reword(topic.id, wording)); }} testID="save-wording" />
        </Popup>
      );
    }
    return (
      <Popup title={topic.prompt} onClose={() => setOpen(null)}>
        <Button label={topic.isOpen ? t.close : t.open} onPress={() => { void change(strand.feedback.setOpen(topic.id, !topic.isOpen)); }} testID="toggle-topic" />
        <Button label={t.reword} kind="secondary" onPress={() => setOpen({ ...open, wording: topic.prompt })} testID="reword-topic" />
        {index > 0 ? <Button label={t.up} kind="secondary" onPress={() => { void change(strand.feedback.move(activityId, topic.id, -1), false); }} testID="topic-up" /> : null}
        {index < topics.length - 1 ? <Button label={t.down} kind="secondary" onPress={() => { void change(strand.feedback.move(activityId, topic.id, 1), false); }} testID="topic-down" /> : null}
      </Popup>
    );
  };

  return (
    <>
      <StatusBanner strandId={strandId} />
      {finishedBy ? <Banner text={strings.sheet.finishedBy(nameOf(finishedBy))} /> : null}
      <Page items={mine ? topics.length : undefined} footer={mine && !finished ? <Button label={t.addTopic} onPress={() => navigation.navigate('NewTopic', { strandId, activityId })} testID="add-topic" /> : undefined}>
        {topics.length ? topics.map(view => (
          <TopicCard key={view.topic.id} view={view} mine={mine} unsent={unsent.has(view.topic.id)}
            onManage={() => setOpen({ kind: 'topic', topicId: view.topic.id })}
            onAnswer={async (value, comment) => { report(await strand.feedback.answer(view.topic.id, value, comment ?? null)); await reload(); }} />
        )) : <Txt muted center>{mine ? t.empty : t.emptyMember}</Txt>}
      </Page>
      {popup()}
    </>
  );
}

const styles = StyleSheet.create({ dots: { fontSize: 26, fontWeight: '700' } });
