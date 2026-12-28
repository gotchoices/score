<script lang="ts">
  import { strings } from '@score/resources';
  import { live } from '$lib/session.svelte';

  let { strandId }: { strandId?: string } = $props();
  const status = $derived(live().status());
  const removed = $derived(!!strandId && !!(live().strand(strandId)?.removed || live().strands().find(s => s.id === strandId)?.removed));
  const unsent = $derived(strandId ? live().unsent(strandId) : null);
</script>

<div aria-live="polite">
  {#if removed}
    <div class="banner warning"><span>{strings.status.removed}</span></div>
  {:else if status.node === 'failed'}
    <div class="banner warning"><span>{strings.status.failed(status.error ?? '')}</span>
      <button type="button" onclick={() => { live().start().catch(() => undefined); }}>{strings.common.tryAgain}</button></div>
  {:else if status.node === 'starting'}
    <div class="banner"><span>{strings.status.starting}</span></div>
  {:else if !status.connected}
    <div class="banner"><span>{strings.status.offline}</span></div>
  {/if}
  {#if !removed && strandId && unsent?.refused}
    <div class="banner warning"><span>{strings.status.refused(unsent.refused)}</span>
      <button type="button" onclick={() => live().clearRefused(strandId)}>{strings.common.close}</button></div>
  {/if}
  {#if !removed && unsent?.count && !status.connected}<div class="banner"><span>{strings.status.unsent(unsent.count)}</span></div>{/if}
  {#if !removed && unsent?.held && status.connected}<div class="banner"><span>{strings.status.held}</span></div>{/if}
</div>
