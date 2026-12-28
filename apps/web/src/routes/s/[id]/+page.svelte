<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { ActivitySummary } from '@score/core';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import StatusBanner from '$lib/components/StatusBanner.svelte';
  import { paths } from '$lib/paths';
  import { confirm, dateText, listNames, live, report, session, StrandData } from '$lib/session.svelte';

  const KEPT = 'score-told-place';
  const id = $derived(page.params['id']!);
  const summary = $derived(live().strands().find(s => s.id === id));
  const info = new StrandData(() => id, async strand => {
    const [activities, players, members, managers, waiting] = await Promise.all([
      strand.activities(), strand.players(), strand.memberKeys(), strand.managerKeys(), strand.waitingManagers(),
    ]);
    return { activities, players, members, managers, waiting, me: strand.memberKey };
  });
  const data = $derived(info.data);
  const isManager = $derived(!!data && data.managers.includes(data.me));
  const managerNames = $derived(data?.players.filter(p => p.id === p.keeperKey && data.managers.includes(p.id)).map(p => p.name) ?? []);
  const kept = $derived(data?.activities.filter(a => !a.removed) ?? []);
  const removed = $derived(data?.activities.filter(a => a.removed) ?? []);
  let showRemoved = $state(false);
  let leaving = $state(false);
  let told = $state(localStorage.getItem(KEPT) !== null);

  // Someone who closed the page before confirming a name has none here yet.
  const nameless = $derived(!!data && !data.players.some(p => p.id === data.me));
  $effect(() => {
    const name = session.model?.profileName();
    if (nameless && name) void session.model?.strand(id)?.setPlayerName(name);
  });

  const forget = async (body: string) => {
    if (!(await confirm(strings.strand.leave, body, strings.strand.forgetAnyway, true))) return;
    if (report(await live().forget(id))) await goto(paths.home, { replaceState: true });
  };
  const leave = async () => {
    if (!(await confirm(strings.strand.leave, strings.strand.leaveBody, strings.strand.leaveConfirm, true))) return;
    leaving = true;
    const left = await live().leave(id);
    leaving = false;
    if (left.ok) await goto(paths.home, { replaceState: true });
    else if (left.kind === 'only-manager') {
      if (await confirm(strings.strand.leave, strings.strand.onlyManager, strings.strand.members)) await goto(paths.members(id));
    } else await forget(left.kind === 'unsent' ? strings.strand.unsentLeave : strings.strand.leaveFailed);
  };
</script>

{#snippet row(a: ActivitySummary)}
  {const detail = $derived(`${a.finished ? strings.strand.finished : strings.strand.inProgress} · ${dateText(a.createdAt)}`)}
  {#if a.type === 'regular'}
    <a class="card" href={paths.game(id, a.id)}><strong>{a.name}</strong><span class="muted small">{detail}</span></a>
  {:else if a.type === 'feedback'}
    <a class="card" href={paths.feedback(id, a.id)}><strong>{a.name}</strong><span class="muted small">{strings.strand.feedback} · {detail}</span></a>
  {:else}
    <div class="card"><strong>{a.name}</strong><span class="muted small">{strings.strand.unknown}</span></div>
  {/if}
{/snippet}

<Header title={summary?.name || strings.strands.unnamed} back={paths.home} />
<StatusBanner strandId={id} />
{#if !told}
  <div class="banner"><span>{strings.web.keepPlace}</span>
    <button type="button" onclick={() => { localStorage.setItem(KEPT, '1'); told = true; }}>{strings.web.gotIt}</button></div>
{/if}
<main class="page">
  {#if !data}<p class="muted center">{summary?.removed ? '' : summary?.state === 'failed' ? strings.strands.failed : strings.strands.opening}</p>{:else}
    {#if data.waiting.includes(data.me)}<p class="banner">{strings.members.waitingNote}</p>{/if}
    <a class="card" href={paths.members(id)}>
      <span class="top"><strong>{strings.strand.members}</strong><span class="muted">{data.members.length}</span></span>
      <span class="muted small">{listNames(data.players.filter(p => data.members.includes(p.id)).map(p => p.name))}</span>
    </a>
    {#if live().canInvite(id)}<a class="button" href={paths.invite(id)}>{strings.strand.invite}</a>{/if}
    {#if data.members.length === 1}<p class="muted">{strings.strand.onlyYou}</p>{/if}
    <h2>{strings.strand.games}</h2>
    {#each kept as a (a.id)}{@render row(a)}{:else}<p class="muted">{strings.strand.noGames}</p>{/each}
    {#if isManager}<a class="button primary" href={paths.newGame(id)}>{strings.strand.newGame}</a>
    {:else if !live().strand(id)?.removed}<p class="muted small">{strings.strand.managersCreate(listNames(managerNames))}</p>{/if}
    {#if removed.length}
      <button class="button plain" type="button" aria-expanded={showRemoved} onclick={() => { showRemoved = !showRemoved; }}>
        {showRemoved ? strings.strand.hideRemoved : strings.strand.showRemoved(removed.length)}</button>
      {#if showRemoved}{#each removed as a (a.id)}{@render row(a)}{/each}{/if}
    {/if}
  {/if}
  <button class="button plain" type="button" disabled={leaving} onclick={leave}>{strings.strand.leave}</button>
</main>
