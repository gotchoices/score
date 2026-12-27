<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { ActivityType, RegularSettings } from '@score/core';
  import { strings } from '@score/resources';
  import Choices from '$lib/components/Choices.svelte';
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
  let type = $state<ActivityType>('regular');
  let name = $state('');
  let busy = $state(false);
  const createFeedback = async (event: SubmitEvent) => {
    event.preventDefault();
    const strand = live().strand(id);
    if (!strand || busy || !name.trim()) return;
    busy = true;
    const created = await strand.createFeedback(name);
    busy = false;
    if (report(created) && created.ok) await goto(paths.feedback(id, created.value), { replaceState: true });
  };
</script>

<Header title={strings.newGame.title} back={paths.strand(id)} />
<main class="page">
  <Choices label={strings.newGame.kind} bind:value={type} options={[{ value: 'regular', label: strings.newGame.scores }, { value: 'feedback', label: strings.newGame.feedback }]} />
  {#if type === 'feedback'}
    <p class="muted">{strings.newGame.feedbackNote}</p>
    <form class="stack" onsubmit={createFeedback}>
      <label class="field">{strings.newGame.feedbackLabel}<input bind:value={name} maxlength="60" placeholder={strings.newGame.feedbackPlaceholder} /></label>
      <button class="button primary" disabled={busy || !name.trim()}>{strings.newGame.feedbackCreate}</button>
    </form>
  {:else}
    <p class="muted">{strings.newGame.everyone}</p>
    <GameForm action={strings.newGame.create} standIns={mine.data ?? []} onsubmit={create} />
  {/if}
</main>
