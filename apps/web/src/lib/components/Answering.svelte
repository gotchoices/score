<script lang="ts">
  import { answerCount, type TopicView } from '@score/core';
  import { answerLabels, strings } from '@score/resources';
  import { confirm } from '$lib/session.svelte';
  import Dialog from './Dialog.svelte';

  let { view, unsent, onanswer }: { view: TopicView; unsent: boolean; onanswer: (value: number, comment?: string) => Promise<unknown> } = $props();
  const t = strings.feedback;
  const topic = $derived(view.topic);
  const mine = $derived(view.mine);
  const labels = $derived(answerLabels(topic, answerCount(topic)));
  const across = $derived(topic.kind === 'scale' || topic.kind === 'yesno' || topic.kind === 'rating');
  /** The answer being saved. It shows as chosen meanwhile. */
  let saving = $state<number | null>(null);
  const busy = $derived(saving !== null);
  const chosen = $derived(saving ?? (mine?.counts ? mine.value : null));
  let raising = $state(false);
  let comment = $state('');
  const timeText = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const send = async (value: number, text?: string) => {
    if (busy) return;
    if (topic.oneTime && !(await confirm(t.final, t.finalBody(labels[value] ?? ''), t.give))) return;
    saving = value;
    try { await onanswer(value, text); } finally { saving = null; }
  };
  const raise = async (event: SubmitEvent) => {
    event.preventDefault();
    await send(1, comment);
    raising = false;
    comment = '';
  };
</script>

{#if topic.kind === 'hand'}
  {#if view.canAnswer}
    <button class={['button', { primary: chosen !== 1 }]} type="button" disabled={busy}
      onclick={() => { if (chosen !== 1 && topic.settings.comments) raising = true; else void send(chosen === 1 ? 0 : 1); }}>{chosen === 1 ? t.lower : t.raise}</button>
  {/if}
  {#if raising}
    <Dialog title={topic.prompt} onclose={() => { raising = false; }}>
      <form class="stack" onsubmit={raise}>
        <label class="field">{t.comment}<textarea bind:value={comment} maxlength="500" rows="3"></textarea></label>
        {#if topic.anonymous}<p class="muted small">{t.commentNote}</p>{/if}
        <button class="button primary" disabled={busy}>{t.raise}</button>
      </form>
    </Dialog>
  {/if}
{:else if !view.canAnswer}
  {#if mine}<strong>{t.yours(labels[mine.value] ?? '')}</strong>{/if}
{:else}
  <div class={['options', { across, rating: topic.kind === 'rating' }]} role="group" aria-label={t.yourAnswer}>
    {#each labels as label, value (value)}
      <button class={['button', { primary: chosen === value }]} type="button" aria-pressed={chosen === value} aria-label={label} disabled={busy} onclick={() => send(value)}>
        {topic.kind === 'scale' || topic.kind === 'rating' ? value + 1 : label}</button>
    {/each}
  </div>
  {#if topic.kind === 'scale'}<div class="ends small"><span>{topic.settings.low}</span><span>{topic.settings.high}</span></div>{/if}
  {#if mine && !mine.counts}<p class="small">{t.faded}</p>{:else if mine?.until}<p class="muted small">{t.until(timeText(mine.until))}</p>{/if}
{/if}
{#if unsent}<p class="muted small">↑ {t.unsent}</p>{/if}

<style>
  .options { display: grid; gap: 0.5rem; }
  .options.across { grid-auto-flow: column; grid-auto-columns: 1fr; }
  .options.rating { grid-auto-flow: row; grid-template-columns: repeat(5, 1fr); }
  .ends { display: flex; justify-content: space-between; gap: 1rem; }
</style>
