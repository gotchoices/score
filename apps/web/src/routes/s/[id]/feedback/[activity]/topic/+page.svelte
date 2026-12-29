<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { MAX_ENTRIES, MAX_QUESTIONS, RATING_TOPS, TOPIC_DEFAULTS, TOPIC_KINDS, type TopicKind, type TopicSettings } from '@score/core';
  import { strings } from '@score/resources';
  import Choices from '$lib/components/Choices.svelte';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { live, report } from '$lib/session.svelte';

  const t = strings.newTopic;
  const FADES = ['0', '5', '15', '45'];
  const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
  const enough = (list: string[]) => list.length >= 2 && list.length <= 10;

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['activity']!);
  let kind = $state<TopicKind>('yesno');
  let prompt = $state('');
  let levels = $state(strings.feedback.levels.join('\n'));
  let options = $state('');
  let low = $state('');
  let high = $state('');
  let names = $state<'named' | 'anonymous'>('named');
  let change = $state<'once' | 'any'>('once');
  let fade = $state('0');
  let totals = $state<TopicSettings['showTotals']>('always');
  let entries = $state('');
  let questions = $state<string>(t.overall);
  let top = $state('10');
  let comments = $state(true);
  let isOpen = $state(true);
  let busy = $state(false);

  const choose = (next: TopicKind) => {
    const defaults = TOPIC_DEFAULTS[next];
    names = defaults.anonymous ? 'anonymous' : 'named';
    change = defaults.oneTime ? 'once' : 'any';
    fade = String(defaults.fadeMinutes ?? 0);
    // Entries are usually opened one at a time, and seeing the average first would sway people.
    isOpen = next !== 'rating';
    totals = next === 'rating' ? 'afterAnswer' : 'always';
    if (next === 'rating') void reuse();
  };
  /** Another entry is usually scored like the last one. */
  const reuse = async () => {
    const last = await live().strand(id)?.feedback.lastRatings(activityId);
    if (!last) return;
    questions = last.questions.join('\n');
    top = String(last.top);
    names = last.anonymous ? 'anonymous' : 'named';
    change = last.oneTime ? 'once' : 'any';
    totals = last.showTotals;
  };
  const own = $derived<Partial<TopicSettings>>(kind === 'level' ? { labels: lines(levels) } : kind === 'choice' ? { options: lines(options) }
    : kind === 'scale' ? { low: low.trim(), high: high.trim(), steps: 5 } : kind === 'hand' ? { comments } : {});
  const rated = $derived({ entries: lines(entries), questions: lines(questions) });
  const ready = $derived(kind === 'rating' ? rated.entries.length > 0 && rated.entries.length <= MAX_ENTRIES && rated.questions.length > 0 && rated.questions.length <= MAX_QUESTIONS
    : !!prompt.trim() && (kind !== 'level' || enough(own.labels!)) && (kind !== 'choice' || enough(own.options!)) && (kind !== 'scale' || (!!own.low && !!own.high)));
  const add = async (event: SubmitEvent) => {
    event.preventDefault();
    const strand = live().strand(id);
    if (!strand || busy || !ready) return;
    busy = true;
    const oneTime = kind !== 'hand' && change === 'once';
    const fades = kind !== 'hand' && !oneTime && fade !== '0';
    const added = kind === 'rating' ? await strand.feedback.addRatings(activityId, { ...rated, top: Number(top), anonymous: names === 'anonymous', oneTime, isOpen, showTotals: totals }) : await strand.feedback.add(activityId, {
      kind, prompt, anonymous: names === 'anonymous', oneTime, isOpen,
      settings: { showTotals: kind === 'hand' ? 'always' : totals, ...own, ...(fades ? { fadeMinutes: Number(fade) } : {}) },
    });
    busy = false;
    if (report(added)) await goto(paths.feedback(id, activityId), { replaceState: true });
  };
</script>

{#snippet toggle(label: string, on: boolean, set: (on: boolean) => void)}
  <label class="card"><span class="top"><span>{label}</span><input type="checkbox" checked={on} onchange={event => set(event.currentTarget.checked)} /></span></label>
{/snippet}

<Header title={t.title} back={paths.feedback(id, activityId)} />
<main class="page">
  <form class="stack" onsubmit={add}>
    <Choices label={t.kind} bind:value={kind} onchange={choose} vertical options={TOPIC_KINDS.map(value => ({ value, label: t.kinds[value] }))} />
    {#if kind === 'rating'}
      <label class="field">{t.entries}<textarea bind:value={entries} rows="6"></textarea></label><p class="muted small">{t.entriesNote}</p>
      <label class="field">{t.questions}<textarea bind:value={questions} rows="3"></textarea></label><p class="muted small">{t.questionsNote}</p>
      <Choices label={t.top} bind:value={top} options={RATING_TOPS.map(n => ({ value: String(n), label: String(n) }))} />
    {:else}<label class="field">{t.prompt}<textarea bind:value={prompt} maxlength="300" rows="2" placeholder={t.examples[kind]}></textarea></label>{/if}
    {#if kind === 'level'}<label class="field">{t.levels}<textarea bind:value={levels} rows="4"></textarea></label><p class="muted small">{t.onePerLine}</p>
    {:else if kind === 'choice'}<label class="field">{t.options}<textarea bind:value={options} rows="4"></textarea></label><p class="muted small">{t.onePerLine}</p>
    {:else if kind === 'scale'}
      <label class="field">{t.low}<input bind:value={low} maxlength="40" placeholder={t.lowExample} /></label>
      <label class="field">{t.high}<input bind:value={high} maxlength="40" placeholder={t.highExample} /></label>
    {/if}
    <h2>{t.fixed}</h2>
    <Choices label={t.names} bind:value={names} options={[{ value: 'named', label: t.named }, { value: 'anonymous', label: t.anonymous }]} />
    {#if kind !== 'hand'}<Choices label={t.change} bind:value={change} options={[{ value: 'once', label: t.once }, { value: 'any', label: t.any }]} />{/if}
    <h2>{t.more}</h2>
    {#if kind === 'hand'}{@render toggle(t.comments, comments, on => { comments = on; })}
    {:else}
      <Choices label={t.totals} bind:value={totals} options={[{ value: 'always', label: t.always }, { value: 'afterAnswer', label: kind === 'rating' ? t.afterScoring : t.afterAnswer }]} />
      {#if change === 'any' && kind !== 'rating'}<Choices label={t.fade} bind:value={fade} options={FADES.map(value => ({ value, label: value === '0' ? t.never : t.minutes(Number(value)) }))} />{/if}
    {/if}
    {@render toggle(kind === 'rating' ? t.openEntries : t.openNow, isOpen, on => { isOpen = on; })}
    <button class="button primary" disabled={busy || !ready}>{kind === 'rating' ? t.addEntries : t.add}</button>
  </form>
</main>

<style>input[type='checkbox'] { width: 24px; height: 24px; accent-color: var(--accent); }</style>
