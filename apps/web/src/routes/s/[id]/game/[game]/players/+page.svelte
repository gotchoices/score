<script lang="ts">
  import { page } from '$app/state';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { gameData, live, report } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['game']!);
  const data = gameData(() => id, () => activityId);
  const game = $derived(data.data);
  const strand = $derived(live().strand(id));
  const hidden = $derived(live().hidden(activityId));
  const nameOf = (key: string) => game?.activity.players.find(p => p.id === key)?.name ?? strings.members.noName;
  let name = $state('');
  let busy = $state(false);

  const act = async (work: () => Promise<unknown>) => {
    busy = true;
    try { await work(); } finally { busy = false; }
    await data.reload();
  };
  const setSuspended = (player: string, suspended: boolean) => act(async () => { if (strand) report(await strand.setParticipation(activityId, player, suspended)); });
  const setHidden = (ids: string[]) => act(() => live().setHidden(activityId, ids));
  const addStandIn = (event: SubmitEvent) => {
    event.preventDefault();
    if (!name.trim() || !strand) return;
    void act(async () => {
      const added = await strand.addStandIn(name);
      if (report(added) && added.ok && report(await strand.setParticipation(activityId, added.value, false))) name = '';
    });
  };
</script>

<Header title={strings.players.title} back={paths.game(id, activityId)} />
<main class="page">
  {#if game}
    {#each game.sheet.columns as column (column.player.id)}
      <div class={["card", { mine: column.mine }]}>
        <div class="top"><strong>{column.player.name}</strong>{#if column.suspended}<span class="muted small">{strings.sheet.suspended}</span>{/if}</div>
        {#if column.isStandIn}<span class="muted small">{strings.players.keptBy(nameOf(column.player.keeperKey))}</span>{/if}
        {#if column.mine && !game.sheet.finished}
          <button class="button" type="button" disabled={busy} onclick={() => setSuspended(column.player.id, !column.suspended)}>{column.suspended ? strings.players.resume : strings.players.suspend}</button>
        {/if}
        {#if !column.mine}<button class="button plain" type="button" disabled={busy} onclick={() => setHidden([...hidden, column.player.id])}>{strings.players.hide}</button>{/if}
      </div>
    {/each}
    {#if !game.sheet.finished}<p class="muted small">{strings.players.awayNote}</p>{/if}
    {#if game.sheet.hidden.length}
      <h2>{strings.sheet.hidden(game.sheet.hidden.length)}</h2>
      {#each game.sheet.hidden as player (player.id)}
        <div class="card"><strong>{player.name}</strong>
          <button class="button" type="button" disabled={busy} onclick={() => setHidden(hidden.filter(x => x !== player.id))}>{strings.players.show}</button></div>
      {/each}
      <p class="muted small">{strings.players.hiddenNote}</p>
    {/if}
    {#if !game.sheet.finished}
      <h2>{strings.players.addStandIn}</h2>
      {#each game.sheet.availableStandIns as player (player.id)}
        <button class="button" type="button" disabled={busy} onclick={() => setSuspended(player.id, false)}>{strings.players.existing(player.name)}</button>
      {/each}
      <form class="stack" onsubmit={addStandIn}>
        <label class="field">{strings.players.standInName}<input bind:value={name} maxlength="40" /></label>
        <p class="muted small">{strings.players.standInNote}</p>
        <button class="button" disabled={busy || !name.trim()}>{strings.players.add}</button>
      </form>
    {/if}
  {/if}
</main>
