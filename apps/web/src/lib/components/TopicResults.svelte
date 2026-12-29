<script lang="ts">
  import { MIN_ANONYMOUS, type TopicView } from '@score/core';
  import { answerLabels, leanText, strings } from '@score/resources';

  /** `names`: whether to show who answered, on a named topic. */
  let { view, names = true }: { view: TopicView; names?: boolean } = $props();
  const t = strings.feedback;
  const topic = $derived(view.topic);
  const labels = $derived(answerLabels(topic, view.tally.length));
  const most = $derived(Math.max(1, ...view.tally.map(x => x.count)));
  const scorers = $derived(view.tally.flatMap(x => x.names.map(name => `${name} ${x.value + 1}`)).join(', '));
</script>

<div class="results">
  {#if topic.kind === 'hand'}
    <strong class="big">{t.handsUp(view.count)}</strong>
    {#if view.hands.length}
      <ol>{#each view.hands as hand (hand.key)}
        <li>✋ {#if names}<strong>{topic.anonymous ? t.noName : hand.name ?? strings.members.noName}</strong>{/if} {hand.comment ?? ''}</li>
      {/each}</ol>
    {/if}
  {:else if view.results === 'answer-first'}<p class="muted">{t.answerFirst}</p>
  {:else if view.results === 'too-few'}<p class="muted">{t.tooFew(view.count, MIN_ANONYMOUS)}</p>
  {:else if !view.count}<p class="muted">{t.count(0)}</p>
  {:else if topic.kind === 'rating'}
    <span><strong class="big">{t.average(view.average!)}</strong> {t.outOf(view.tally.length)}</span>
    <p class="muted">{t.scoredBy(view.count)}{#if names && scorers}: {scorers}{/if}</p>
  {:else if topic.kind === 'scale'}
    <strong class="big">{leanText(topic, view.lean!)}</strong>
    <div class="bars">
      {#each view.tally as x (x.value)}
        <div role="img" aria-label={`${labels[x.value]}: ${x.count}`}>
          <span class="muted">{x.count || ''}</span><i class={{ none: !x.count }} style:height={`${6 + (94 * x.count) / most}%`}></i>
        </div>
      {/each}
    </div>
    <div class="ends muted"><span>{topic.settings.low}</span><span>{topic.settings.high}</span></div>
    <p class="muted">{t.count(view.count)}</p>
  {:else}
    {#each view.tally as x (x.value)}
      <div class="tally">
        <span class="ends"><strong>{labels[x.value]}</strong><strong class="big">{x.count}</strong></span>
        <span class="track"><i style:width={`${(100 * x.count) / view.count}%`}></i></span>
        {#if names && x.names.length}<span class="muted">{x.names.join(', ')}</span>{/if}
      </div>
    {/each}
    <p class="muted">{t.count(view.count)}</p>
  {/if}
</div>

<style>
  .results { display: grid; gap: 0.6em; }
  .big { font-size: 1.5em; line-height: 1.2; }
  .muted { font-size: 0.85em; }
  ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.4em; overflow-wrap: anywhere; }
  .tally { display: grid; gap: 0.25em; }
  .ends { display: flex; justify-content: space-between; align-items: center; gap: 1em; }
  .track { height: 0.7em; border-radius: 0.35em; background: var(--border); overflow: hidden; }
  .track i { display: block; height: 100%; background: var(--accent); }
  .bars { display: flex; gap: 0.4em; height: 5.5em; }
  .bars div { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; }
  .bars i { display: block; background: var(--accent); border-radius: 0.2em; flex-shrink: 1; }
  .bars i.none { background: var(--border); }
</style>
