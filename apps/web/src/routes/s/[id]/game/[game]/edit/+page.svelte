<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { RegularSettings } from '@score/core';
  import { strings } from '@score/resources';
  import GameForm from '$lib/components/GameForm.svelte';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { gameData, live, report } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['game']!);
  const game = gameData(() => id, () => activityId);
  const save = async (name: string, settings: RegularSettings) => {
    const saved = await live().strand(id)?.updateRegular(activityId, name, settings);
    if (saved && report(saved)) await goto(paths.game(id, activityId), { replaceState: true });
  };
</script>

<Header title={strings.newGame.editTitle} back={paths.game(id, activityId)} />
<main class="page">
  {#if game.data}<GameForm name={game.data.name} settings={game.data.activity.settings} action={strings.newGame.save} onsubmit={save} />{/if}
</main>
