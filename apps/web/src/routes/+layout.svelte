<script lang="ts">
  import '../app.css';
  import { colors, strings } from '@score/resources';
  import { onMount, type Snippet } from 'svelte';
  import logo from '../../../../packages/resources/brand/logo.svg';
  import Dialog from '$lib/components/Dialog.svelte';
  import { sampleModel } from '$lib/open';
  import { session } from '$lib/session.svelte';
  import { canRun, claimTab, insideAnotherApp, takeOver } from '$lib/tab';

  let { children }: { children: Snippet } = $props();
  let place = $state<'opening' | 'here' | 'elsewhere' | 'unsupported' | 'failed'>('opening');
  let problem = $state('');

  const variables = (theme: typeof colors.light) => Object.entries(theme).map(([name, value]) => `--${name}:${value}`).join(';');
  const theme = `<style>:root{${variables(colors.light)}}@media(prefers-color-scheme:dark){:root{${variables(colors.dark)}}}</style>`;

  const open = async () => {
    const sample = await sampleModel();
    if (sample) { session.use(sample); place = 'here'; return; }
    if (!canRun()) { place = 'unsupported'; return; }
    const { createBrowserModel, stopBrowserNode } = await import('$lib/sereus/host');
    const mine = await claimTab(async () => { place = 'elsewhere'; await stopBrowserNode(); });
    if (!mine) { place = 'elsewhere'; return; }
    const model = createBrowserModel();
    await model.load();
    session.use(model);
    place = 'here';
    // Asks the browser not to clear this site's data when it runs short of space.
    void navigator.storage?.persist?.();
    // A failure is shown on every page, with a way to try again.
    model.start().catch(error => console.warn('[score] Sereus did not start:', error));
  };
  onMount(() => {
    open().catch((error: unknown) => {
      console.error('[score] could not open:', error);
      problem = error instanceof Error ? error.message : String(error);
      place = 'failed';
    });
  });
</script>

<svelte:head>{@html theme}</svelte:head>

{#if place === 'here'}
  {#if insideAnotherApp()}<div class="banner warning"><span>{strings.web.inApp}</span></div>{/if}
  {@render children()}
{:else}
  <main class="page start">
    <img src={logo} alt="" width="96" height="94" />
    {#if place === 'opening'}<p class="muted">{strings.web.loading}</p>
    {:else if place === 'unsupported'}<p>{strings.web.unsupported}</p>
    {:else if place === 'failed'}
      <p>{strings.status.failed(problem)}</p>
      <button class="button primary" type="button" onclick={() => location.reload()}>{strings.common.tryAgain}</button>
    {:else}
      <h1>{strings.web.elsewhere}</h1>
      <p class="muted">{strings.web.elsewhereBody}</p>
      <button class="button primary" type="button" onclick={takeOver}>{strings.web.useHere}</button>
    {/if}
  </main>
{/if}

{#if session.question}
  {const question = $derived(session.question)}
  <Dialog title={question.title} onclose={() => question.answer(false)}>
    <p>{question.body}</p>
    <button class="button {question.danger ? 'danger' : 'primary'}" type="button" onclick={() => question.answer(true)}>{question.action}</button>
    <button class="button plain" type="button" onclick={() => question.answer(false)}>{strings.common.cancel}</button>
  </Dialog>
{/if}
{#if session.notice}
  <Dialog title={strings.appName} onclose={() => { session.notice = null; }}><p role="alert">{session.notice}</p></Dialog>
{/if}

<style>
  .start { min-height: 100dvh; align-content: center; justify-items: center; text-align: center; }
</style>
