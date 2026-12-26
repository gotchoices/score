<script lang="ts">
  import { type Cell, cellAt, type Column, displayOrder, roundsToShow, scoreKey, type Sheet } from '@score/core';
  import { strings } from '@score/resources';

  /** Without `onpress` it is only for looking at, as in the presentation view. */
  let { sheet, activityId, memberKey, unsent, onpress, large = false }: {
    sheet: Sheet; activityId: string; memberKey: string; unsent: ReadonlySet<string>;
    onpress?: (column: Column, cell: Cell) => void; large?: boolean;
  } = $props();

  const columns = $derived(large ? sheet.columns : displayOrder(sheet));
  const rounds = $derived(large ? sheet.rounds : roundsToShow(sheet));
  let scroller: HTMLDivElement;
  const latest = $derived(rounds.length);
  // Show the latest round when the sheet opens and when one is added, but not when a score arrives:
  // someone may be reading further up. The page can still change size just after it opens.
  let atEnd = true;
  const toEnd = () => { if (atEnd) scroller.scrollTop = scroller.scrollHeight; };
  const onscroll = () => { atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 8; };
  $effect(() => { if (latest) { atEnd = true; toEnd(); } });
  $effect(() => {
    const observer = new ResizeObserver(toEnd);
    observer.observe(scroller);
    observer.observe(scroller.firstElementChild!);
    return () => observer.disconnect();
  });

  const columnClass = (column: Column, i: number) =>
    ({ mine: column.mine && !large, own: !large && i === 0 && column.player.id === memberKey });
  const words = strings.sheet.cell;
  const missingText = (missing: Column['missing']) => (missing === 'strong' ? words.missingEarlier : missing === 'mild' ? words.missing : '');
  const label = (column: Column, cell: Cell, waiting: boolean): string => [
    `${column.player.name}, ${strings.sheet.round(cell.round)}`,
    cell.points !== null ? String(cell.points) : missingText(cell.missing) || words.blank,
    cell.edited ? words.edited : '', cell.verifiedBy.length ? words.verified : '', cell.photos ? words.photo : '', waiting ? words.unsent : '',
  ].filter(Boolean).join(', ');
</script>

{#snippet content(cell: Cell, waiting: boolean)}
  <span aria-hidden="true">{cell.points !== null ? cell.points : cell.missing === 'strong' ? '!' : cell.canEnter && onpress ? '+' : cell.missing === 'mild' ? '…' : ''}</span>
  <span class="marks" aria-hidden="true">
    {#if waiting}↑{/if}{#if cell.points !== null && cell.photos}▣{/if}{#if cell.points !== null && cell.edited}✎{/if}{#if cell.verifiedBy.length}<b>✓</b>{/if}
  </span>
{/snippet}

<div class={["scroller", { large }]} bind:this={scroller} {onscroll}>
  <table>
    <thead>
      <tr>
        <th class="round" scope="col"><span aria-hidden="true">{strings.sheet.roundShort}</span><span class="sr">{strings.sheet.round(0).split(' ')[0]}</span></th>
        {#each columns as column, i (column.player.id)}
          <th scope="col" class={columnClass(column, i)}>
            <span class="name">{column.player.name}{#if column.player.id === memberKey && !large}<span class="sr"> ({words.you})</span>{/if}</span>
            <span class="total"><span class="sr">{strings.sheet.total} </span>{column.total}</span>
            <span class={["rank", { first: column.rank === 1 }]}>
              {column.suspended ? strings.sheet.suspended : column.rank === null ? '\u00a0' : strings.sheet.rank(column.rank)}
              {#if column.missing !== 'none'}<span class="flag {column.missing}" aria-hidden="true">{column.missing === 'strong' ? '!' : '…'}</span><span class="sr">{missingText(column.missing)}</span>{/if}
            </span>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rounds as round (round)}
        <tr>
          <th class="round" scope="row">{round}</th>
          {#each columns as column, i (column.player.id)}
            {const cell = $derived(cellAt(column, round))}
            {const waiting = $derived(unsent.has(scoreKey(activityId, column.player.id, round)))}
            <td class={[cell?.missing, columnClass(column, i)]}>
              {#if cell && onpress && (cell.points !== null || cell.canEnter || cell.revision > 0)}
                <button type="button" aria-label={label(column, cell, waiting)} class={{ offer: cell.points === null }} onclick={() => onpress(column, cell)}>
                  {@render content(cell, waiting)}
                </button>
              {:else if cell}
                <span class="value"><span class="sr">{label(column, cell, waiting)}</span>{@render content(cell, waiting)}</span>
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .scroller { overflow: auto; flex: 1; min-height: 0; }
  table { border-collapse: separate; border-spacing: 0; width: 100%; font-variant-numeric: tabular-nums; }
  th, td { background: var(--surface); border: 0 solid var(--border); border-width: 0 1px 1px 0; padding: 0; min-width: 5rem; text-align: center; height: 48px; }
  thead th { position: sticky; top: 0; z-index: 2; padding: 0.4rem 0.3rem; border-bottom-width: 2px; }
  .round { position: sticky; left: 0; z-index: 1; min-width: 2.6rem; width: 2.6rem; font-weight: 400; font-size: 0.85rem; color: var(--textMuted); background: var(--background); }
  .own { position: sticky; left: 2.6rem; z-index: 1; }
  thead .round, thead .own { z-index: 3; }
  .mine { background: var(--mine); }
  .name { display: block; max-width: 11rem; margin: 0 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.85rem; }
  .total { display: block; font-size: 1.6rem; line-height: 1.2; }
  .rank { display: block; font-size: 0.85rem; color: var(--textMuted); }
  .rank.first { color: var(--accent); }
  .flag { display: inline-block; min-width: 1.3em; border-radius: 1em; font-weight: 900; }
  td.mild, .flag.mild { background: var(--mild); color: var(--text); }
  td.strong, .flag.strong { background: var(--strong); color: var(--onStrong); }
  td button, .value { position: relative; display: grid; place-content: center; width: 100%; min-height: 48px; font: inherit; font-size: 1.15rem; font-weight: 600; color: inherit; background: none; border: 0; }
  td button { cursor: pointer; }
  td button:hover { outline: 2px solid var(--accent); outline-offset: -2px; }
  td:not(.mild):not(.strong) .offer { color: var(--accent); }
  .marks { position: absolute; top: 2px; right: 5px; font-size: 0.7rem; color: var(--textMuted); }
  .marks b { color: var(--success); }
  .large { font-size: clamp(1rem, 1.6vw, 1.8rem); }
  .large th, .large td, .large .value { height: auto; min-height: 0; }
  .large .value { font-size: 1.5em; padding: 0.15em; }
  .large .name { font-size: 1.3em; }
  .large .total { font-size: 3em; }
  .large .rank { font-size: 1.2em; }
</style>
