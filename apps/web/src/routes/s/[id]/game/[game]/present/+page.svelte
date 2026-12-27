<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { strings } from '@score/resources';
  import Grid from '$lib/components/Grid.svelte';
  import { keepAwake } from '$lib/awake.svelte';
  import { paths } from '$lib/paths';
  import { gameData } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['game']!);
  const data = gameData(() => id, () => activityId);
  const game = $derived(data.data);
  const back = $derived(paths.game(id, activityId));

  // The best first, so that a room can read the standings from left to right.
  const sheet = $derived(game && {
    ...game.sheet,
    columns: [...game.sheet.columns].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.player.name.localeCompare(b.player.name)),
  });

  keepAwake();
</script>

<svelte:head><title>{game?.name ?? strings.appName}</title></svelte:head>
<svelte:window onkeydown={e => { if (e.key === 'Escape') void goto(back); }} />

<main>
  {#if game && sheet}
    <h1>{game.name}</h1>
    {#if sheet.rounds.length}<Grid {sheet} {activityId} memberKey="" unsent={new Set()} large />
    {:else}<p class="muted">{strings.web.waitingScores}</p>{/if}
  {/if}
  <a class="leave" href={back} aria-label={strings.web.leavePresent}>×</a>
</main>

<style>
  main { height: 100dvh; display: flex; flex-direction: column; gap: 1rem; padding: 1.5vw; }
  h1 { font-size: clamp(1.6rem, 3vw, 3.4rem); text-align: center; }
  p { font-size: 2rem; text-align: center; margin: auto; }
  .leave { position: fixed; top: 0.6rem; right: 0.8rem; font-size: 1.8rem; text-decoration: none; color: var(--textMuted); padding: 0.3rem 0.7rem; opacity: 0.5; }
  .leave:hover, .leave:focus-visible { opacity: 1; }
</style>
