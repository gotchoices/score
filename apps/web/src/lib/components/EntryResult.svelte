<script lang="ts">
  import { type EntryView, MIN_ANONYMOUS } from '@score/core';
  import { strings } from '@score/resources';
  import TopicResults from './TopicResults.svelte';

  /** An entry's average, and that of each question. `names`: whether to show who gave what, where they are recorded. */
  let { entry, names = true, questions = true }: { entry: EntryView; names?: boolean; questions?: boolean } = $props();
  const t = strings.feedback;
</script>

{#if entry.average !== null}
  <p><strong class="big">{t.average(entry.average)}</strong> {t.outOf(entry.top)}<br /><span class="muted">{t.scoredBy(entry.count)}</span></p>
{:else}<p class="muted">{entry.results === 'answer-first' ? t.waitingAnswer : entry.results === 'too-few' ? t.waitingMore(MIN_ANONYMOUS) : t.scoredBy(entry.count)}</p>{/if}
{#if questions && (entry.topics.length > 1 || (names && !entry.topics[0]!.topic.anonymous))}
  {#each entry.topics as view (view.topic.id)}{#if view.average !== null}<h3>{view.topic.prompt}</h3><TopicResults {view} {names} />{/if}{/each}
{/if}

<style>
  p { margin: 0; }
  .big { font-size: 1.8em; }
  .muted { font-size: 0.85em; }
  h3 { margin: 0.6em 0 0; font-size: 1em; }
</style>
