<script lang="ts">
  import { page } from '$app/state';
  import type { Result } from '@score/core';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { confirm, live, report, StrandData } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const info = new StrandData(() => id, async strand => {
    const [players, members, managers, waiting] = await Promise.all([
      strand.players(), strand.memberKeys(), strand.managerKeys(), strand.waitingManagers(),
    ]);
    return { players, members, managers, waiting, me: strand.memberKey };
  });
  const data = $derived(info.data);
  const nameOf = (key: string) => data?.players.find(p => p.id === key)?.name || strings.members.noName;
  const members = $derived([...data?.members ?? []].sort((a, b) => Number(b === data?.me) - Number(a === data?.me) || nameOf(a).localeCompare(nameOf(b))));
  const manage = $derived(!!data && data.managers.includes(data.me));
  let renaming = $state<string | null>(null);
  let busy = $state(false);

  const change = async (title: string, body: string, act: () => Promise<Result>, danger = false) => {
    if (!(await confirm(title, body, title, danger))) return;
    busy = true;
    report(await act());
    busy = false;
    await info.reload();
  };
  const rename = async (event: SubmitEvent) => {
    event.preventDefault();
    const result = await live().strand(id)?.setPlayerName(renaming ?? '');
    if (result && report(result)) renaming = null;
    await info.reload();
  };
</script>

<Header title={strings.members.title} back={paths.strand(id)} />
<main class="page">
  {#if data}
    {#each members as key (key)}
      {const isManager = $derived(data.managers.includes(key))}
      {const me = $derived(key === data.me)}
      <div class={["card", { mine: me }]}>
        <div class="top"><strong>{nameOf(key)}{me ? ` (${strings.members.you})` : ''}</strong>
          {#if isManager}<span class="muted small">{strings.members.manager}</span>{:else if data.waiting.includes(key)}<span class="muted small">{strings.members.waiting}</span>{/if}</div>
        {#if me && renaming === null}<button class="button plain" type="button" onclick={() => { renaming = nameOf(key); }}>{strings.members.rename}</button>{/if}
        {#if me && renaming !== null}
          <form class="stack" onsubmit={rename}>
            <label class="field">{strings.join.nameLabel}<input bind:value={renaming} maxlength="40" /></label>
            <button class="button" disabled={!renaming.trim()}>{strings.common.save}</button>
          </form>
        {/if}
        {#if manage && !me && !isManager}
          <button class="button" type="button" disabled={busy} onclick={() => change(strings.members.makeManager, strings.members.makeManagerBody(nameOf(key)), () => live().makeManager(id, key))}>{strings.members.makeManager}</button>
          <button class="button danger" type="button" disabled={busy} onclick={() => change(strings.members.remove, strings.members.removeBody(nameOf(key)), () => live().removeMember(id, key), true)}>{strings.members.remove}</button>
        {/if}
      </div>
    {/each}
    {#each data.players.filter(p => p.id !== p.keeperKey || !data.members.includes(p.id)) as p (p.id)}
      <div class="card"><strong>{p.name}</strong><span class="muted small">{p.id === p.keeperKey ? strings.members.left : strings.members.standIn(nameOf(p.keeperKey))}</span></div>
    {/each}
    <p class="muted small">{strings.settings.privacyBody}</p>
  {/if}
</main>
