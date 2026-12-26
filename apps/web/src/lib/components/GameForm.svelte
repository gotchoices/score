<script lang="ts">
  import type { Player, RegularSettings } from '@score/core';
  import { strings } from '@score/resources';
  import Choices from './Choices.svelte';

  let { name: firstName = '', settings, standIns = [], action, onsubmit }: {
    name?: string; settings?: RegularSettings; standIns?: Player[]; action: string;
    onsubmit: (name: string, settings: RegularSettings, standIns: string[]) => Promise<void>;
  } = $props();
  // The form starts from what it is given. Later changes by others don't replace what is being typed.
  // svelte-ignore state_referenced_locally
  let [name, win, target] = $state([firstName, settings?.win ?? 'high', settings?.target?.toString() ?? '']) as [string, RegularSettings['win'], string];
  let chosen = $state<string[]>([]);
  let busy = $state(false);
  const goal = $derived(target.trim() ? Number(target) : undefined);
  const badTarget = $derived(goal !== undefined && !Number.isSafeInteger(goal));
  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy || !name.trim() || badTarget) return;
    busy = true;
    try { await onsubmit(name, goal === undefined ? { win } : { win, target: goal }, chosen); } finally { busy = false; }
  };
</script>

<form class="stack" onsubmit={submit}>
  <label class="field">{strings.newGame.label}<input bind:value={name} maxlength="60" placeholder={strings.newGame.placeholder} /></label>
  <Choices label={strings.newGame.wins} bind:value={win}
    options={[{ value: 'high', label: strings.newGame.high }, { value: 'low', label: strings.newGame.low }, { value: 'none', label: strings.newGame.none }]} />
  <label class="field">{strings.newGame.target}<input bind:value={target} inputmode="numeric" maxlength="10" /></label>
  <p class="muted small">{badTarget ? strings.newGame.targetInvalid : strings.newGame.targetNote}</p>
  {#if standIns.length}
    <h2>{strings.newGame.standIns}</h2>
    {#each standIns as player (player.id)}
      <label class="card"><span class="top"><span>{player.name}</span><input type="checkbox" value={player.id} bind:group={chosen} /></span></label>
    {/each}
  {/if}
  <button class="button primary" disabled={busy || !name.trim() || badTarget}>{action}</button>
</form>

<style>input[type='checkbox'] { width: 24px; height: 24px; accent-color: var(--accent); }</style>
