<script lang="ts">
  import { strings } from '@score/resources';
  import Dialog from './Dialog.svelte';

  let { title, points, totalWithout, onsave, onclose }: {
    title: string; points: number | null; totalWithout: number; onsave: (points: number) => Promise<void>; onclose: () => void;
  } = $props();
  // svelte-ignore state_referenced_locally
  let text = $state(points === null ? '' : String(points));
  let busy = $state(false);
  let input: HTMLInputElement;
  // A minus sign typed on a phone may be a dash.
  const value = $derived(/^[-−–]?\d{1,9}$/.test(text.trim()) ? Number(text.trim().replace(/^[−–]/, '-')) || 0 : null);
  $effect(() => { input.focus(); input.select(); });

  const flip = () => {
    text = /^[-−–]/.test(text.trim()) ? text.trim().slice(1) : `-${text.trim()}`;
    input.focus();
  };
  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (value === null || busy) return;
    if (value === points) { onclose(); return; }
    busy = true;
    try { await onsave(value); } finally { busy = false; }
  };
</script>

<Dialog {title} {onclose}>
  <form class="stack" onsubmit={save}>
    <div class="line">
      <!-- Phones show digits only for this, so a button gives the minus sign. -->
      <input bind:this={input} bind:value={text} inputmode="numeric" autocomplete="off" maxlength="10" aria-label={title} />
      <button class="button" type="button" onclick={flip} aria-label={strings.entry.plusMinus}>±</button>
    </div>
    <p class="muted small center" aria-live="polite">{value === null ? '\u00a0' : strings.entry.total(totalWithout + value)}</p>
    <button class="button primary" disabled={value === null || busy}>{strings.entry.save}</button>
  </form>
</Dialog>

<style>
  .line { display: flex; gap: 0.6rem; }
  input { flex: 1; min-width: 0; font: inherit; font-size: 2.4rem; font-weight: 700; text-align: center; color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: 12px; }
  .line .button { font-size: 1.6rem; min-width: 64px; }
</style>
