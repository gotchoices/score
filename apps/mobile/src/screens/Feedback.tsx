import type { TopicView } from '@score/core';
import { strings } from '@score/resources';
import React, { useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { setFinished, setRemoved } from '../activity';
import { EntryCard, Ranking } from '../feedback/EntryCard';
import { TopicCard } from '../feedback/TopicCard';
import { report, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Popup } from '../sheet/Popup';
import { StatusBanner } from '../StatusBanner';
import { Banner, Busy, Button, Field, Page, Txt, useColors } from '../ui';

const t = strings.feedback;
type Open = { kind: 'menu' } | { kind: 'topic'; topicId: string; wording?: string } | { kind: 'entry'; name: string; renamed?: string } | null;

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

  const { items, ranking, mine, finished, finishedBy, isMember, players } = activity;
  const nameOf = (key: string) => players.find(p => p.id === key)?.name ?? strings.members.noName;
  /** Runs a change, says so if it was refused, and closes the panel once it shows. */
  const change = async (work: ReturnType<typeof strand.feedback.setOpen>, close = true) => {
    const worked = report(await work);
    await reload();
    if (worked && close) setOpen(null);
  };

  const moves = (index: number, topicId: string) => <>
    {index > 0 ? <Button label={t.up} kind="secondary" onPress={() => { void change(strand.feedback.move(activityId, topicId, -1), false); }} testID="topic-up" /> : null}
    {index < items.length - 1 ? <Button label={t.down} kind="secondary" onPress={() => { void change(strand.feedback.move(activityId, topicId, 1), false); }} testID="topic-down" /> : null}
  </>;
  const answer = async (view: TopicView, value: number, comment?: string) => { report(await strand.feedback.answer(view.topic.id, value, comment ?? null)); await reload(); };
  const ranked = ranking.length ? <Ranking entries={ranking} finished={finished} /> : null;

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
    if (open.kind === 'entry') {
      const at = items.findIndex(i => i.entry?.name === open.name);
      const entry = items[at]?.entry;
      if (!entry) return null;
      const { renamed } = open;
      const first = entry.topics[0]!.topic.id;
      if (renamed !== undefined) {
        return (
          <Popup title={t.renameEntry} onClose={() => setOpen(null)}>
            <Field label={t.renameEntry} note={t.renameEntryNote} value={renamed} onChangeText={text => setOpen({ ...open, renamed: text })} maxLength={100} testID="entry-name" />
            <Button label={strings.common.save} disabled={!renamed.trim()} onPress={() => { void change(strand.feedback.renameEntry(activityId, entry.name, renamed)); }} testID="save-entry-name" />
          </Popup>
        );
      }
      return (
        <Popup title={entry.name} onClose={() => setOpen(null)}>
          <Button label={entry.isOpen ? t.closeEntry : t.openEntry} onPress={() => { void change(strand.feedback.setEntryOpen(activityId, entry.name, !entry.isOpen)); }} testID="toggle-entry" />
          <Button label={t.renameEntry} kind="secondary" onPress={() => setOpen({ ...open, renamed: entry.name })} testID="rename-entry" />
          {moves(at, first)}
        </Popup>
      );
    }
    const index = items.findIndex(i => i.topic?.topic.id === open.topicId);
    const topic = items[index]?.topic?.topic;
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
        {moves(index, topic.id)}
      </Popup>
    );
  };

  return (
    <>
      <StatusBanner strandId={strandId} />
      {finishedBy ? <Banner text={strings.sheet.finishedBy(nameOf(finishedBy))} /> : null}
      <Page items={mine ? items.length : undefined} footer={mine && !finished ? <Button label={t.addTopic} onPress={() => navigation.navigate('NewTopic', { strandId, activityId })} testID="add-topic" /> : undefined}>
        {mine ? ranked : null}
        {items.length ? items.map(({ key, topic: view, entry }) => (entry
          ? <EntryCard key={key} entry={entry} mine={mine} unsent={unsent} onAnswer={answer} onManage={() => setOpen({ kind: 'entry', name: entry.name })} />
          : <TopicCard key={key} view={view} mine={mine} unsent={unsent.has(key)} onManage={() => setOpen({ kind: 'topic', topicId: key })} onAnswer={(value, comment) => answer(view, value, comment)} />
        )) : <Txt muted center>{mine ? t.empty : t.emptyMember}</Txt>}
        {mine ? null : ranked}
      </Page>
      {popup()}
    </>
  );
}

const styles = StyleSheet.create({ dots: { fontSize: 26, fontWeight: '700' } });
