<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { RegularSettings } from '@score/core';
  import { strings } from '@score/resources';
  import GameForm from '$lib/components/GameForm.svelte';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { live, report, StrandData } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const mine = new StrandData(() => id, async strand => (await strand.players()).filter(p => p.keeperKey === strand.memberKey && p.id !== p.keeperKey));
  const create = async (name: string, settings: RegularSettings, standIns: string[]) => {
    const strand = live().strand(id);
    if (!strand) return;
    const created = await strand.createRegular(name, settings);
    if (!report(created) || !created.ok) return;
    for (const player of standIns) report(await strand.setParticipation(created.value, player, false));
    await goto(paths.game(id, created.value), { replaceState: true });
  };
</script>

<Header title={strings.newGame.title} back={paths.strand(id)} />
<main class="page">
  <p class="muted">{strings.newGame.everyone}</p>
  <GameForm action={strings.newGame.create} standIns={mine.data ?? []} onsubmit={create} />
</main>
