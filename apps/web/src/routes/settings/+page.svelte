<script lang="ts">
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { live } from '$lib/session.svelte';

  let name = $state(live().profileName() ?? '');
  let relay = $state(live().relay());
  let phase = $state<'idle' | 'checking' | 'failed' | 'saved'>('idle');
  const use = async (address: string) => {
    phase = 'checking';
    const result = await live().setRelay(address.trim());
    if (!result.ok) console.warn(`[score] relay: ${result.error.message}`);
    phase = result.ok ? 'saved' : 'failed';
    if (result.ok) relay = address.trim();
  };
</script>

<Header title={strings.settings.title} back={paths.home} />
<main class="page">
  <form class="stack" onsubmit={e => { e.preventDefault(); if (name.trim()) void live().setProfileName(name); }}>
    <label class="field">{strings.settings.profile}<input bind:value={name} maxlength="40" autocomplete="given-name" /></label>
    <p class="muted small">{strings.settings.profileNote}</p>
    <button class="button" disabled={!name.trim() || name.trim() === live().profileName()}>{strings.common.save}</button>
  </form>
  <a class="button" href={paths.cadrons}>{strings.cadrons.title}</a>
  <h2>{strings.settings.relay}</h2>
  <p class="muted">{strings.settings.relayNote}</p>
  <p>{live().status().connected ? strings.settings.connected : strings.settings.notConnected}</p>
  <form class="stack" onsubmit={e => { e.preventDefault(); void use(relay); }}>
    <label class="field">{strings.settings.relayAddress}<textarea bind:value={relay} rows="3" spellcheck="false" autocomplete="off" oninput={() => { phase = 'idle'; }}></textarea></label>
    <div aria-live="polite">
      {#if phase === 'failed'}<p class="banner warning">{strings.settings.relayFailed}</p>{/if}
      {#if phase === 'saved'}<p class="banner">{strings.settings.relaySaved}</p>{/if}
    </div>
    <button class="button" disabled={phase === 'checking' || !relay.trim() || relay.trim() === live().relay()}>{phase === 'checking' ? strings.settings.relayChecking : strings.settings.relayCheck}</button>
    {#if live().relay() !== live().defaultRelay}
      <button class="button plain" type="button" disabled={phase === 'checking'} onclick={() => use(live().defaultRelay)}>{strings.settings.relayDefault}</button>
    {/if}
  </form>
  <h2>{strings.settings.privacy}</h2>
  <p class="muted">{strings.settings.privacyBody}</p>
</main>
