<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { EntryView, Result, TopicView } from '@score/core';
  import { strings } from '@score/resources';
  import { setFinished, setRemoved } from '$lib/activity';
  import Answering from '$lib/components/Answering.svelte';
  import Dialog from '$lib/components/Dialog.svelte';
  import EntryResult from '$lib/components/EntryResult.svelte';
  import Header from '$lib/components/Header.svelte';
  import Ranking from '$lib/components/Ranking.svelte';
  import StatusBanner from '$lib/components/StatusBanner.svelte';
  import TopicResults from '$lib/components/TopicResults.svelte';
  import { paths } from '$lib/paths';
  import { feedbackData, live, report } from '$lib/session.svelte';

  const t = strings.feedback;
  type Open = { kind: 'menu' | 'about' } | { kind: 'topic' | 'reword' | 'rename'; topicId: string } | null;
  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['activity']!);
  const data = feedbackData(() => id, () => activityId);
  const activity = $derived(data.data);
  const strand = $derived(live().strand(id));
  const unsent = $derived(live().unsent(id).items);
  let open = $state.raw<Open>(null);
  let wording = $state('');
  let answering = $state<string[]>([]);
  const close = () => { open = null; };

  const selected = $derived.by(() => {
    if (!activity || !open || !('topicId' in open)) return null;
    const { kind, topicId } = open;
    const index = activity.items.findIndex(i => i.key === topicId);
    const found = activity.items[index];
    return found ? { kind, index, entry: found.entry, topic: found.entry?.topics[0]!.topic ?? found.topic!.topic } : null;
  });
  const nameOf = (key: string) => activity?.players.find(p => p.id === key)?.name ?? strings.members.noName;
  const change = async (work: Promise<Result> | undefined, thenClose = true) => {
    if (!work) return;
    const worked = report(await work);
    await data.reload();
    if (worked && thenClose) close();
  };
  const finish = async (finished: boolean) => {
    close();
    if (strand) await setFinished(strand, activityId, finished);
    await data.reload();
  };
  const remove = async (removed: boolean) => {
    close();
    if (!strand || !(await setRemoved(strand, activityId, removed, nameOf))) return;
    if (removed) await goto(paths.strand(id), { replaceState: true });
    else await data.reload();
  };
  const answer = async (topicId: string, value: number, comment?: string) => {
    if (strand) report(await strand.feedback.answer(topicId, value, comment ?? null));
    await data.reload();
  };
  const scoring = (entry: EntryView) => !activity?.mine || answering.includes(entry.name) || entry.topics.some(v => v.mine);
  const facts = ({ topic }: TopicView) => [topic.isOpen ? null : t.closed, topic.anonymous ? t.anonymous : t.named,
    topic.kind === 'hand' ? null : topic.oneTime ? t.oneTime : t.continuous].filter(Boolean).join(' · ');
</script>

<Header title={activity?.name ?? ''} back={paths.strand(id)}>
  {#snippet actions()}
    {#if activity}
      <a class="wide" href={paths.presentFeedback(id, activityId)}>{strings.web.present}</a>
      <button class="link menu" type="button" aria-label={t.menu} onclick={() => { open = { kind: 'menu' }; }}>⋯</button>
    {/if}
  {/snippet}
</Header>
<StatusBanner strandId={id} />
{#if activity?.finishedBy}<p class="banner">{strings.sheet.finishedBy(nameOf(activity.finishedBy))}</p>{/if}
<main class="page">
  {#if activity === null}<p>{strings.sheet.gone}</p>
  {:else if !activity || !strand}<p class="muted center">{strings.strands.opening}</p>
  {:else}
    {#snippet ranked()}{#if activity.ranking.length}<section class="card" aria-label={t.ranking}><Ranking entries={activity.ranking} finished={activity.finished} /></section>{/if}{/snippet}
    {#if activity.mine}{@render ranked()}{/if}
    {#each activity.items as item (item.key)}
      {#if item.entry}
        {const entry = $derived(item.entry)}
        {const first = $derived(entry.topics[0]!)}
        <section class="card" aria-label={entry.name}>
          <h2>{entry.name}</h2>
          <p class="muted small">{facts(first)}</p>
          {#if first.topic.settings.reworded}<p class="muted small">{t.reworded}</p>{/if}
          <EntryResult {entry} questions={!scoring(entry)} />
          {#if scoring(entry)}
            {#if entry.topics.some(v => v.canAnswer)}<p class="small">{first.topic.anonymous ? t.anonymousNote : t.namedNote}</p>{/if}
            {#each entry.topics as view (view.topic.id)}
              <div class="stack" role="group" aria-label={view.topic.prompt}>
                <strong>{view.topic.prompt}</strong>
                <Answering {view} unsent={unsent.has(view.topic.id)} onanswer={value => answer(view.topic.id, value)} />
                {#if view.average !== null && (entry.topics.length > 1 || !view.topic.anonymous)}<TopicResults {view} />{/if}
              </div>
            {/each}
          {:else if first.canAnswer}<button class="button plain" type="button" onclick={() => { answering = [...answering, entry.name]; }}>{t.scoreMyself}</button>{/if}
          {#if activity.mine}<button class="button" type="button" onclick={() => { open = { kind: 'topic', topicId: item.key }; }}>{t.manageEntry}</button>{/if}
        </section>
      {:else}
      {const view = $derived(item.topic)}
      {const topic = $derived(view.topic)}
      <section class="card" aria-label={topic.prompt}>
        <h2>{topic.prompt}</h2>
        <p class="muted small">{facts(view)}</p>
        {#if topic.settings.reworded}<p class="muted small">{t.reworded}</p>{/if}
        {#snippet giving()}
          <Answering {view} unsent={unsent.has(topic.id)} onanswer={(value, comment) => answer(topic.id, value, comment)} />
        {/snippet}
        {#if topic.kind === null}<p>{strings.strand.unknown}</p>
        {:else if activity.mine}
          <TopicResults {view} />
          {#if view.mine || answering.includes(topic.id)}{@render giving()}
          {:else if view.canAnswer}<button class="button plain" type="button" onclick={() => { answering = [...answering, topic.id]; }}>{t.alsoAnswer}</button>{/if}
          <button class="button" type="button" onclick={() => { open = { kind: 'topic', topicId: topic.id }; }}>{t.manage}</button>
        {:else}
          {#if view.canAnswer}<p class="small">{topic.anonymous ? t.anonymousNote : t.namedNote} {topic.anonymous && topic.kind === 'hand' ? t.anonymousHand : ''}</p>{/if}
          {@render giving()}
          <TopicResults {view} />
          {#if topic.anonymous && view.canAnswer}<button class="link small" type="button" onclick={() => { open = { kind: 'about' }; }}>{t.whyAnonymous}</button>{/if}
        {/if}
      </section>
      {/if}
    {:else}<p class="muted center">{activity.mine ? t.empty : t.emptyMember}</p>{/each}
    {#if !activity.mine}{@render ranked()}{/if}
    {#if activity.mine && !activity.finished}<a class="button primary" href={paths.newTopic(id, activityId)}>{t.addTopic}</a>{/if}

    {#if open?.kind === 'menu'}
      <Dialog title={activity.name} onclose={close}>
        <a class="button" href={paths.presentFeedback(id, activityId)}>{strings.web.present}</a>
        {#if activity.mine}<a class="button" href={paths.renameFeedback(id, activityId)}>{t.rename}</a>{/if}
        {#if activity.isMember}
          <button class="button" type="button" onclick={() => finish(!activity.finished)}>{activity.finished ? strings.sheet.reopen : strings.sheet.finish}</button>
          <button class="button" type="button" onclick={() => remove(!activity.removed)}>{activity.removed ? strings.sheet.restore : strings.sheet.remove}</button>
        {/if}
      </Dialog>
    {:else if open?.kind === 'about'}
      <Dialog title={t.anonymousTitle} onclose={close}><p>{t.anonymousBody}</p></Dialog>
    {:else if selected?.kind === 'reword'}
      <Dialog title={t.reword} onclose={close}>
        <form class="stack" onsubmit={event => { event.preventDefault(); void change(strand.feedback.reword(selected.topic.id, wording)); }}>
          <label class="field">{strings.newTopic.prompt}<textarea bind:value={wording} maxlength="300" rows="3"></textarea></label>
          <p class="muted small">{t.rewordNote}</p>
          <button class="button primary" disabled={!wording.trim()}>{strings.common.save}</button>
        </form>
      </Dialog>
    {:else if selected?.kind === 'rename' && selected.entry}
      {const { name } = $derived(selected.entry)}
      <Dialog title={t.renameEntry} onclose={close}>
        <form class="stack" onsubmit={event => { event.preventDefault(); void change(strand.feedback.renameEntry(activityId, name, wording)); }}>
          <label class="field">{t.renameEntry}<input bind:value={wording} maxlength="100" /></label>
          <p class="muted small">{t.renameEntryNote}</p>
          <button class="button primary" disabled={!wording.trim()}>{strings.common.save}</button>
        </form>
      </Dialog>
    {:else if selected}
      {const { topic, index, entry } = $derived(selected)}
      <Dialog title={entry?.name ?? topic.prompt} onclose={close}>
        {#if entry}
          <button class="button primary" type="button" onclick={() => change(strand.feedback.setEntryOpen(activityId, entry.name, !entry.isOpen))}>{entry.isOpen ? t.closeEntry : t.openEntry}</button>
          <button class="button" type="button" onclick={() => { wording = entry.name; open = { kind: 'rename', topicId: topic.id }; }}>{t.renameEntry}</button>
        {:else}
        <button class="button primary" type="button" onclick={() => change(strand.feedback.setOpen(topic.id, !topic.isOpen))}>{topic.isOpen ? t.close : t.open}</button>
        <button class="button" type="button" onclick={() => { wording = topic.prompt; open = { kind: 'reword', topicId: topic.id }; }}>{t.reword}</button>
        {/if}
        {#if index > 0}<button class="button" type="button" onclick={() => change(strand.feedback.move(activityId, topic.id, -1), false)}>{t.up}</button>{/if}
        {#if index < activity.items.length - 1}<button class="button" type="button" onclick={() => change(strand.feedback.move(activityId, topic.id, 1), false)}>{t.down}</button>{/if}
      </Dialog>
    {/if}
  {/if}
</main>

<style>
  h2 { margin: 0; font-size: 1.25rem; }
  .menu { font-size: 1.6rem; line-height: 1; text-decoration: none; color: var(--accent); min-width: 48px; }
  .card .link { justify-self: start; color: var(--accent); }
  @media (max-width: 40rem) { .wide { display: none; } }
</style>
