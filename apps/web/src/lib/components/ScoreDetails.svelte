<script lang="ts">
  import { type Cell, type Column, type Game, scoreHistory, type ScoreStrand } from '@score/core';
  import { strings } from '@score/resources';
  import { dateText, listNames } from '$lib/session.svelte';
  import Dialog from './Dialog.svelte';
  import Photos from './Photos.svelte';

  let { game, strand, column, cell, unsent, onedit, onphoto, onclear, onverify, onclose }: {
    game: Game; strand: ScoreStrand; column: Column; cell: Cell; unsent: boolean;
    onedit: () => void; onphoto: () => void; onclear: () => Promise<void>; onverify: (confirmed: boolean) => Promise<void>; onclose: () => void;
  } = $props();
  let busy = $state(false);
  const activity = $derived(game.activity);
  const nameOf = (key: string) => activity.players.find(p => p.id === key)?.name ?? strings.members.noName;
  const versions = $derived(scoreHistory(activity.entries, activity.verifications, column.player.id, cell.round));
  const verified = $derived(cell.verifiedBy.includes(strand.memberKey));
  const isMember = $derived(activity.memberKeys.includes(strand.memberKey));
  const photosOf = (revision: number) => activity.proofs
    .filter(p => p.playerId === column.player.id && p.round === cell.round && p.revision === revision).map(p => p.photo);
  const act = async (work: () => Promise<void>) => {
    busy = true;
    try { await work(); } finally { busy = false; }
  };
</script>

<Dialog title={strings.entry.title(column.player.name, cell.round)} {onclose}>
  <p class="points">{cell.points ?? strings.score.cleared}</p>
  {#if unsent}<p class="muted center">{strings.score.unsent}</p>{/if}
  {#if cell.verifiedBy.length}<p class="center">{strings.score.verifiedBy(listNames(cell.verifiedBy.map(nameOf)))}</p>{/if}
  <Photos {strand} photos={photosOf(cell.revision)} />
  {#if cell.canEnter}<button class="button primary" type="button" disabled={busy} onclick={onedit}>{strings.score.edit}</button>{/if}
  {#if column.mine && isMember && cell.points !== null}<button class="button" type="button" disabled={busy} onclick={onphoto}>{strings.score.addPhoto}</button>{/if}
  {#if cell.canEnter && cell.points !== null}<button class="button danger" type="button" disabled={busy} onclick={() => act(onclear)}>{strings.score.clear}</button>{/if}
  {#if !column.mine && isMember && cell.points !== null}
    <button class={["button", { primary: !verified }]} type="button" disabled={busy} onclick={() => act(() => onverify(!verified))}>
      {verified ? strings.score.unverify : strings.score.verify}
    </button>
  {/if}
  <h2>{strings.score.history}</h2>
  <ol>
    {#each versions as version, i (version.revision)}
      <li>
        {version.points === null ? strings.score.cleared : i === 0 ? strings.score.entered(version.points) : strings.score.changed(version.points)}
        <div class="muted small">{nameOf(column.player.keeperKey)} · {dateText(version.at)}</div>
        {#if version.revision !== cell.revision}<Photos {strand} photos={photosOf(version.revision)} small />{/if}
        {#each version.verifications as v (`${v.verifierKey}${v.step}`)}
          <div class="muted small">{v.confirmed ? strings.score.verifiedStep(nameOf(v.verifierKey)) : strings.score.unverifiedStep(nameOf(v.verifierKey))} · {dateText(v.at)}</div>
        {/each}
      </li>
    {/each}
  </ol>
  <p class="muted small">{strings.score.clock}</p>
</Dialog>

<style>
  .points { font-size: 2rem; font-weight: 700; text-align: center; }
  ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.6rem; }
</style>
