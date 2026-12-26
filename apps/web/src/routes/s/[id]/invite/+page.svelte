<script lang="ts" module>
  import type { Invitation, InvitationKind } from '@score/core';
  /** The member invitation last made for each strand, so that reopening the page shows the same code. */
  const current = new Map<string, Invitation>();
</script>

<script lang="ts">
  import { page } from '$app/state';
  import { strings } from '@score/resources';
  import QRCode from 'qrcode';
  import { untrack } from 'svelte';
  import Choices from '$lib/components/Choices.svelte';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { confirm, dateText, live, StrandData } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const names = new StrandData(() => id, async strand => {
    const [members, players] = await Promise.all([strand.memberKeys(), strand.players()]);
    return members.map(key => players.find(p => p.id === key)?.name ?? strings.members.noName).sort((a, b) => a.localeCompare(b));
  });
  let kind = $state<InvitationKind>('member');
  let made = $state.raw<Partial<Record<InvitationKind, Invitation>>>({});
  let phase = $state<'idle' | 'making' | 'failed'>('idle');
  let copied = $state(false);
  let code = $state('');
  const connected = $derived(live().status().connected);
  const invitation = $derived(made[kind] ?? (kind === 'member' ? current.get(id) : undefined));
  const usable = $derived(!!invitation && new Date(invitation.expiresAt).getTime() > Date.now());

  const make = async () => {
    phase = 'making';
    const wanted = kind;
    const result = await live().invite(id, wanted);
    if (result.ok) {
      made = { ...made, [wanted]: result.value };
      if (wanted === 'member') current.set(id, result.value);
    } else console.warn(`[score] invite: ${result.error.message}`);
    phase = result.ok ? 'idle' : 'failed';
  };
  const again = async () => {
    if (kind === 'member' || await confirm(strings.invite.managerMake, strings.invite.managerExplain, strings.common.continue)) await make();
  };
  $effect(() => { if (kind === 'member' && connected && !usable && untrack(() => phase) === 'idle') void untrack(make); });
  $effect(() => {
    const link = invitation?.link;
    copied = false;
    code = '';
    // Always dark on white: many scanners can't read an inverted code.
    if (link) void QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'L', margin: 2 }).then(svg => { code = svg; });
  });
  const copy = async () => { await navigator.clipboard.writeText(invitation!.link); copied = true; };
</script>

<Header title={strings.invite.title} back={paths.strand(id)} />
<main class="page">
  <Choices label={strings.invite.kind} bind:value={kind} onchange={() => { phase = 'idle'; }}
    options={[{ value: 'member', label: strings.invite.member }, { value: 'manager', label: strings.invite.managerKind }]} />
  {#if !connected}<p class="banner warning">{strings.invite.offline}</p>{/if}
  {#if phase === 'failed'}<p class="banner warning"><span>{strings.invite.failed}</span><button type="button" onclick={make}>{strings.common.tryAgain}</button></p>{/if}
  {#if usable && invitation}
    <p class="center">{kind === 'member' ? strings.invite.body : strings.invite.managerBody}</p>
    <div class="code" role="img" aria-label={strings.invite.code}>{@html code}</div>
    <p class="muted small center">{strings.invite.expires(dateText(invitation.expiresAt))}<br />{strings.invite.keepOpen}</p>
    <button class="button primary" type="button" onclick={copy}>{copied ? strings.web.copied : strings.web.copy}</button>
    <button class="button plain" type="button" disabled={!connected || phase === 'making'} onclick={again}>{strings.invite.renew}</button>
  {:else if phase === 'making'}<p class="muted center" aria-live="polite">{strings.invite.making}</p>
  {:else if kind === 'manager'}
    <p class="muted">{strings.invite.managerBody}</p>
    <button class="button" type="button" disabled={!connected} onclick={again}>{strings.invite.managerMake}</button>
  {/if}
  <h2>{strings.invite.joined}</h2>
  <p aria-live="polite">{(names.data ?? []).join(', ')}</p>
  <p class="muted small">{strings.invite.notCancelled}</p>
</main>

<style>
  .code { justify-self: center; width: min(100%, 70dvh); background: #fff; border-radius: 12px; overflow: hidden; }
  .code :global(svg) { display: block; width: 100%; height: auto; }
</style>
