<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { strings } from '@score/resources';
  import { keepAwake } from '$lib/awake.svelte';
  import EntryResult from '$lib/components/EntryResult.svelte';
  import Ranking from '$lib/components/Ranking.svelte';
  import TopicResults from '$lib/components/TopicResults.svelte';
  import { paths } from '$lib/paths';
  import { feedbackData } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['activity']!);
  const data = feedbackData(() => id, () => activityId);
  const activity = $derived(data.data);
  const back = $derived(paths.feedback(id, activityId));
  const RANKING = 'ranking';
  const items = $derived(activity?.items.filter(i => i.entry || i.topic.topic.kind !== null) ?? []);
  const titleOf = (item: (typeof items)[number]) => item.entry?.name ?? item.topic!.topic.prompt;
  // Nothing is shown to the room until it is picked here.
  let shown = $state<string[]>([]);
  let names = $state(false);
  let choosing = $state(true);
  const chosen = $derived(items.filter(i => shown.includes(i.key)));
  const ranked = $derived(shown.includes(RANKING));
  keepAwake();
</script>

<svelte:head><title>{activity?.name ?? strings.appName}</title></svelte:head>
<svelte:window onkeydown={event => { if (event.key === 'Escape') void goto(back); }} />

{#if choosing}
  <main class="page">
    <h1>{strings.web.showTopics}</h1>
    {#if items.some(i => i.entry)}
      <label class="card"><span class="top"><span>{strings.feedback.ranking}</span><input type="checkbox" value={RANKING} bind:group={shown} /></span></label>
    {/if}
    {#each items as item (item.key)}
      <label class="card"><span class="top"><span>{titleOf(item)}</span><input type="checkbox" value={item.key} bind:group={shown} /></span></label>
    {/each}
    {#if activity?.topics.some(v => !v.topic.anonymous)}
      <label class="card"><span class="top"><span>{strings.web.showNames}</span><input type="checkbox" bind:checked={names} /></span></label>
    {/if}
    <button class="button primary" type="button" disabled={!shown.length} onclick={() => { choosing = false; }}>{strings.web.present}</button>
    <a class="button plain" href={back}>{strings.web.leavePresent}</a>
  </main>
{:else}
  <main class={['present', { one: chosen.length + (ranked ? 1 : 0) === 1 }]}>
    {#if ranked}
      <section aria-label={strings.feedback.ranking}>
        {#if activity?.ranking.length}<Ranking entries={activity.ranking} finished={activity.finished} />{:else}<h2>{strings.feedback.ranking}</h2><p class="muted">{strings.web.waitingScores}</p>{/if}
      </section>
    {/if}
    {#each chosen as item (item.key)}
      <section aria-label={titleOf(item)}><h2>{titleOf(item)}</h2>{#if item.entry}<EntryResult entry={item.entry} {names} />{:else}<TopicResults view={item.topic} {names} />{/if}</section>
    {/each}
    <nav><button type="button" onclick={() => { choosing = true; }} aria-label={strings.web.chooseTopics}>☰</button><a href={back} aria-label={strings.web.leavePresent}>×</a></nav>
  </main>
{/if}

<style>
  input[type='checkbox'] { width: 24px; height: 24px; accent-color: var(--accent); }
  .present { min-height: 100dvh; padding: 3vw; font-size: clamp(1.4rem, 2vw, 2.6rem); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24em), 1fr)); gap: 2em 3em; align-content: center; }
  .present.one { grid-template-columns: minmax(0, 32em); justify-content: center; }
  h2 { font-size: 1.4em; margin: 0 0 0.6em; }
  nav { position: fixed; top: 0.6rem; right: 0.8rem; opacity: 0.5; }
  nav:hover, nav:focus-within { opacity: 1; }
  nav > * { font: inherit; font-size: 1.8rem; line-height: 1; text-decoration: none; color: var(--textMuted); background: none; border: 0; padding: 0.3rem 0.7rem; cursor: pointer; }
</style>
