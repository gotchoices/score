<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { blanksToFill, briefly, type Cell, cellAt, type Column, followingEntry, latestEvent, myColumns, nextEntry, scoreKey } from '@score/core';
  import { strings } from '@score/resources';
  import Camera from '$lib/components/Camera.svelte';
  import Dialog from '$lib/components/Dialog.svelte';
  import Entry from '$lib/components/Entry.svelte';
  import Grid from '$lib/components/Grid.svelte';
  import Header from '$lib/components/Header.svelte';
  import ScoreDetails from '$lib/components/ScoreDetails.svelte';
  import StatusBanner from '$lib/components/StatusBanner.svelte';
  import { paths } from '$lib/paths';
  import { confirm, gameData, live, report } from '$lib/session.svelte';

  type Open = { kind: 'enter' | 'details' | 'photo'; playerId: string; round: number } | { kind: 'menu' } | null;

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['game']!);
  const data = gameData(() => id, () => activityId);
  const game = $derived(data.data);
  const strand = $derived(live().strand(id));
  const unsent = $derived(live().unsent(id).scores);
  let open = $state.raw<Open>(null);
  let nextButton = $state<HTMLButtonElement>();

  const sheet = $derived(game?.sheet);
  const mine = $derived(sheet ? myColumns(sheet) : []);
  const next = $derived(sheet ? nextEntry(sheet) : null);
  const finish = $derived(game && latestEvent(game.activity.events));
  const target = $derived(game?.activity.settings.target);
  const isMember = $derived(!!game && !!strand && game.activity.memberKeys.includes(strand.memberKey));
  const nameOf = (key: string) => game?.activity.players.find(p => p.id === key)?.name ?? strings.members.noName;
  const selected = $derived.by(() => {
    if (!sheet || !open || open.kind === 'menu') return null;
    const { playerId, round } = open;
    const column = sheet.columns.find(c => c.player.id === playerId);
    const cell = column && cellAt(column, round);
    return column && cell ? { kind: open.kind, column, cell } : null;
  });

  const press = (column: Column, cell: Cell) => {
    open = { kind: cell.points === null && cell.revision === 0 ? 'enter' : 'details', playerId: column.player.id, round: cell.round };
  };
  const close = () => { open = null; };

  const save = async (column: Column, round: number, points: number) => {
    if (!strand || !sheet || !report(await strand.setScore(activityId, column.player.id, round, points))) return;
    // Entering a score is taken as coming back.
    if (column.suspended) report(await strand.setParticipation(activityId, column.player.id, false));
    // Someone who keeps several players goes straight on to the next one's score for the round.
    const following = followingEntry(sheet, column.player.id, round);
    // Read the sheet again first: clicking the score before it shows would open it as a blank.
    await briefly(data.reload());
    open = following ? { kind: 'enter', playerId: following.player.id, round } : null;
    // Enter opens the next round, so a whole game can be entered from the keyboard.
    if (!following) setTimeout(() => nextButton?.focus());
  };
  const setFinished = async (finished: boolean) => {
    open = null;
    if (!strand || (finished && !(await confirm(strings.sheet.finish, strings.sheet.finishBody, strings.sheet.finish)))) return;
    report(await (finished ? strand.finish(activityId) : strand.reopen(activityId)));
    await data.reload();
  };
  const fill = async (column: Column) => {
    open = null;
    if (!strand || !sheet) return;
    const blanks = blanksToFill(sheet, column.player.id).length;
    if (!(await confirm(strings.sheet.fill, strings.sheet.fillBody(blanks, column.player.name), strings.sheet.fillConfirm))) return;
    report(await strand.fillBlanks(activityId, column.player.id));
    await data.reload();
  };
  const setRemoved = async (removed: boolean) => {
    open = null;
    if (!strand) return;
    const keptBy = (await strand.activities()).find(a => a.id === activityId)?.keptBy ?? [];
    const last = removed && keptBy.every(key => key === strand.memberKey);
    if (removed) {
      const others = strings.sheet.stillKept(keptBy.filter(key => key !== strand.memberKey).map(nameOf).join(', '));
      const body = last ? strings.sheet.lastRemove : `${strings.sheet.removeBody} ${others}`;
      if (!(await confirm(strings.sheet.remove, body, last ? strings.sheet.deleteConfirm : strings.sheet.remove, last))) return;
    }
    if (!report(await strand.setRemoved(activityId, removed))) return;
    if (last) report(await strand.purge(activityId));
    if (removed) await goto(paths.strand(id), { replaceState: true });
    else await data.reload();
  };
</script>

<div class="screen">
  <Header title={game?.name ?? ''} back={paths.strand(id)}>
    {#snippet actions()}
      {#if game}
        <a class="wide" href={paths.present(id, activityId)}>{strings.web.present}</a>
        <button class="link menu" type="button" aria-label={strings.sheet.menu} onclick={() => { open = { kind: 'menu' }; }}>⋯</button>
      {/if}
    {/snippet}
  </Header>
  <StatusBanner strandId={id} />
  {#if game === null}<p class="page">{strings.sheet.gone}</p>
  {:else if !game || !strand || !sheet}<p class="page muted center">{strings.strands.opening}</p>
  {:else}
    {#if sheet.finished && finish}<p class="banner">{strings.sheet.finishedBy(nameOf(finish.memberKey))}</p>{/if}
    {#if !sheet.finished && target !== undefined}
      {#each sheet.columns.filter(c => c.targetReached) as column (column.player.id)}<p class="banner">{strings.sheet.target(column.player.name, target)}</p>{/each}
    {/if}
    {#if !sheet.rounds.length}<p class="muted center empty">{sheet.finished ? strings.sheet.emptyFinished : strings.sheet.empty}</p>{/if}
    <Grid {sheet} {activityId} memberKey={strand.memberKey} {unsent} onpress={press} />
    <footer>
      <span class="muted small">{sheet.averageTotal === null ? '' : strings.sheet.average(String(Math.round(sheet.averageTotal * 10) / 10))}</span>
      {#if sheet.hidden.length}<a class="small" href={paths.players(id, activityId)}>{strings.sheet.hidden(sheet.hidden.length)}</a>{/if}
      {#if next}
        <button bind:this={nextButton} class="button primary" type="button" onclick={() => press(next.column, next.cell)}>
          {next.column.isStandIn ? strings.sheet.enterFor(next.column.player.name, next.cell.round) : strings.sheet.enter(next.cell.round)}</button>
      {/if}
    </footer>

    {#if open?.kind === 'menu'}
      <Dialog title={game.name} onclose={close}>
        <p class="muted">{game.activity.settings.win === 'high' ? strings.sheet.highWins : game.activity.settings.win === 'low' ? strings.sheet.lowWins : strings.sheet.noWinner}</p>
        <a class="button" href={paths.players(id, activityId)}>{strings.sheet.players}</a>
        <a class="button" href={paths.present(id, activityId)}>{strings.web.present}</a>
        {#if game.mine}<a class="button" href={paths.editGame(id, activityId)}>{strings.sheet.edit}</a>{/if}
        {#each mine.filter(c => blanksToFill(sheet, c.player.id).length) as column (column.player.id)}
          <button class="button" type="button" onclick={() => fill(column)}>{strings.sheet.fill}{mine.length > 1 ? ` (${column.player.name})` : ''}</button>
        {/each}
        {#if isMember}
          <button class="button" type="button" onclick={() => setFinished(!sheet.finished)}>{sheet.finished ? strings.sheet.reopen : strings.sheet.finish}</button>
          <button class="button" type="button" onclick={() => setRemoved(!game.removed)}>{game.removed ? strings.sheet.restore : strings.sheet.remove}</button>
        {/if}
      </Dialog>
    {:else if selected}
      {const { kind, column, cell } = $derived(selected)}
      {#key `${kind}/${column.player.id}/${cell.round}`}
        {#if kind === 'enter'}
          <Entry title={strings.entry.title(column.player.name, cell.round)} points={cell.points} totalWithout={column.total - (cell.points ?? 0)}
            onsave={points => save(column, cell.round, points)} onclose={close} />
        {:else if kind === 'photo'}
          <Camera onclose={close} onuse={async bytes => {
            if (report(await strand.addPhoto(activityId, column.player.id, cell.round, cell.revision, bytes))) open = { kind: 'details', playerId: column.player.id, round: cell.round };
            await data.reload();
          }} />
        {:else}
          <ScoreDetails {game} {strand} {column} {cell} unsent={unsent.has(scoreKey(activityId, column.player.id, cell.round))}
            onedit={() => { open = { kind: 'enter', playerId: column.player.id, round: cell.round }; }}
            onphoto={() => { open = { kind: 'photo', playerId: column.player.id, round: cell.round }; }}
            onclear={async () => {
              if (!(await confirm(strings.score.clear, strings.score.clearBody, strings.score.clear, true))) return;
              if (report(await strand.setScore(activityId, column.player.id, cell.round, null))) open = null;
              await data.reload();
            }}
            onverify={async confirmed => { report(await strand.setVerified(activityId, column.player.id, cell.round, cell.revision, confirmed)); await data.reload(); }}
            onclose={close} />
        {/if}
      {/key}
    {/if}
  {/if}
</div>

<style>
  .screen { height: 100dvh; display: flex; flex-direction: column; }
  .menu { font-size: 1.6rem; line-height: 1; text-decoration: none; color: var(--accent); min-width: 48px; }
  .empty { padding: 1rem; }
  footer { display: flex; align-items: center; gap: 1rem; padding: 0.7rem 1rem; border-top: 1px solid var(--border); }
  footer .button { margin-left: auto; min-width: min(20rem, 60vw); }
  @media (max-width: 40rem) { .wide { display: none; } footer { flex-wrap: wrap; justify-content: space-between; } footer .button { width: 100%; } }
</style>
