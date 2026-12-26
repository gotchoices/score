<script lang="ts">
  import { strings } from '@score/resources';
  import type { Snippet } from 'svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
  const id = $props.id();
  let dialog: HTMLDialogElement;
  $effect(() => { dialog.showModal(); });
</script>

<!-- A click on the dialog itself, rather than what is in it, is a click outside the panel. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-labelledby={id} {onclose} onclick={e => { if (e.target === dialog) dialog.close(); }}>
  <div class="panel">
    <header>
      <h2 {id}>{title}</h2>
      <button class="link" type="button" onclick={() => dialog.close()}>{strings.common.close}</button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  dialog { border: 0; padding: 0; width: min(28rem, 100vw); max-width: 100vw; max-height: 90dvh; border-radius: 20px; background: var(--background); color: var(--text); }
  dialog::backdrop { background: var(--scrim); }
  .panel { display: grid; gap: 0.75rem; padding: 1rem; }
  header { display: flex; align-items: center; }
  h2 { flex: 1; margin: 0; }
  .link { color: var(--accent); }
  @media (max-width: 40rem) {
    dialog { margin: auto 0 0; width: 100vw; border-radius: 20px 20px 0 0; }
  }
</style>
