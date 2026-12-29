<script lang="ts">
  import type { EntryView } from '@score/core';
  import { strings } from '@score/resources';

  let { entries, finished }: { entries: EntryView[]; finished: boolean } = $props();
  const t = strings.feedback;
</script>

<h2>{finished ? t.finalRanking : t.ranking}</h2>
<table>
  <tbody>
    {#each entries as entry (entry.name)}
      <tr>
        <td>{entry.rank}</td>
        <th scope="row">{entry.name}<span class="muted">{t.scoredBy(entry.count)}</span></th>
        <td class="average">{t.average(entry.average!)}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  h2 { margin: 0; font-size: 1.25em; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 0.4em 0.6em 0.4em 0; text-align: left; vertical-align: middle; border-top: 1px solid var(--border); overflow-wrap: anywhere; }
  .muted { display: block; font-size: 0.8em; font-weight: 400; }
  .average { text-align: right; font-size: 1.4em; font-weight: 700; padding-right: 0; }
</style>
