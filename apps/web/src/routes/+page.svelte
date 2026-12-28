<script lang="ts">
  import type { StrandSummary } from '@score/core';
  import { strings } from '@score/resources';
  import logo from '../../../../packages/resources/brand/logo.svg';
  import Header from '$lib/components/Header.svelte';
  import StatusBanner from '$lib/components/StatusBanner.svelte';
  import { paths } from '$lib/paths';
  import { live } from '$lib/session.svelte';

  let name = $state('');
  const strands = $derived(live().strands());
  const detail = (strand: StrandSummary): string => {
    if (strand.removed) return strings.strands.removed;
    if (strand.state === 'failed') return strings.strands.failed;
    const game = strand.activeGame ? strings.strands.playing(strand.activeGame) : strings.strands.noGame;
    return strand.state === 'opening' ? `${strings.strands.opening} ${strand.activeGame ? game : ''}`.trim() : game;
  };
  const go = (event: SubmitEvent) => { event.preventDefault(); if (name.trim()) void live().setProfileName(name); };
</script>

{#if !live().profileName()}
  <main class="page">
    <img src={logo} alt="" width="96" height="94" />
    <h1 class="center">{strings.welcome.title}</h1>
    <p class="muted center">{strings.welcome.body}</p>
    <form class="stack" onsubmit={go}>
      <label class="field">{strings.welcome.nameLabel}<input bind:value={name} maxlength="40" autocomplete="given-name" /></label>
      <p class="muted small">{strings.welcome.note}</p>
      <button class="button primary" disabled={!name.trim()}>{strings.common.continue}</button>
    </form>
  </main>
{:else}
  <Header title={strings.strands.title}>{#snippet actions()}<a href={paths.settings}>{strings.strands.settings}</a>{/snippet}</Header>
  <StatusBanner />
  <main class="page">
    {#each strands as strand (strand.id)}
      <a class="card" href={paths.strand(strand.id)}><strong>{strand.name || strings.strands.unnamed}</strong><span class="muted small">{detail(strand)}</span></a>
    {:else}
      <h2 class="center">{strings.strands.emptyTitle}</h2>
      <p class="muted center">{strings.strands.emptyBody}</p>
    {/each}
    <a class="button primary" href={paths.newStrand}>{strings.strands.start}</a>
    <a class="button" href={paths.join}>{strings.strands.join}</a>
  </main>
{/if}

<style>img { justify-self: center; margin-top: 2rem; }</style>
