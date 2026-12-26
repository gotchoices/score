<script lang="ts">
  import type { Cadron, CadronResult } from '@score/core';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { confirm, live } from '$lib/session.svelte';

  const words = strings.cadrons;
  const REFRESH_MS = 4000;
  let list = $state.raw<readonly Cadron[]>([]);
  let code = $state('');
  let busy = $state(false);
  let said = $state<{ text: string; warning: boolean } | null>(null);

  const read = async () => {
    const found = await live().cadrons();
    if (found.ok) list = found.value;
  };
  $effect(() => {
    void read();
    const timer = setInterval(() => { void read(); }, REFRESH_MS);
    return () => clearInterval(timer);
  });

  const run = async (work: () => Promise<CadronResult>, done: string | null) => {
    busy = true;
    const result = await work();
    if (!result.ok) console.warn(`[score] cadron: ${result.kind}: ${result.message}`);
    said = result.ok ? done ? { text: done, warning: false } : null : { text: words.errors[result.kind], warning: true };
    await read();
    busy = false;
    return result.ok;
  };
  const add = async (event: SubmitEvent) => {
    event.preventDefault();
    said = null;
    const found = await live().inspectCadron(code);
    if (!found.ok) { said = { text: words.errors[found.kind], warning: true }; return; }
    const { host, id, anywhere, secure } = found.value;
    const notes = [...(anywhere ? [] : [words.homeOnly]), ...(!secure && location.protocol === 'https:' ? [words.notSecure] : [])];
    if (!(await confirm(words.approve, [words.approveBody(host ?? words.noHost, id.slice(-6)), ...notes].join('\n\n'), words.add))) return;
    if (await run(() => live().addCadron(code), words.added)) code = '';
  };
  const remove = async (id: string) => {
    if (await confirm(words.remove, words.removeBody, words.remove, true)) await run(() => live().removeCadron(id), null);
  };
</script>

<Header title={words.title} back={paths.settings} />
<main class="page">
  <p class="muted">{words.about}</p>
  <div class="card"><strong>{words.thisDevice}</strong></div>
  {#each list as c (c.id)}
    <div class="card">
      <strong>{c.host ?? words.noHost}</strong>
      <span class="muted small">{[c.connected ? words.connected : words.notConnected, ...(c.alwaysOn ? [words.alwaysOn] : [])].join(' · ')}</span>
      <button class="button danger" type="button" disabled={busy} onclick={() => remove(c.id)}>{words.remove}</button>
    </div>
  {/each}
  <div aria-live="polite">
    {#if said}<p class={['banner', { warning: said.warning }]}>{said.text}</p>{/if}
    {#if busy}<p>{words.adding}</p>{/if}
  </div>
  <form class="stack" onsubmit={add}>
    <p class="muted small">{words.how}</p>
    <label class="field">{words.paste}<textarea bind:value={code} rows="4" spellcheck="false" autocomplete="off"></textarea></label>
    <button class="button primary" disabled={busy || !code.trim()}>{words.check}</button>
  </form>
</main>
