<script lang="ts">
  import { goto } from '$app/navigation';
  import { type JoinErrorKind, type JoinStage, parseInviteLink } from '@score/core';
  import { strings } from '@score/resources';
  import { onDestroy } from 'svelte';
  import Header from '$lib/components/Header.svelte';
  import { clearInvitation, pendingInvitation, setInvitation } from '$lib/invitation';
  import { paths } from '$lib/paths';
  import { live, report, session } from '$lib/session.svelte';

  const SLOW_MS = 30_000;
  const model = live();
  const given = pendingInvitation();
  let link = $state.raw(given ? parseInviteLink(given) : null);
  let text = $state('');
  let name = $state(model.profileName() ?? '');
  let stage = $state<JoinStage>('connecting');
  let strandId = $state<string>();
  let failure = $state<JoinErrorKind | undefined>(given && !parseInviteLink(given) ? 'not-an-invitation' : undefined);
  let slow = $state(false);
  let confirmed = $state(false);
  let gone = false;
  onDestroy(() => { gone = true; });

  const enter = async (id: string) => {
    clearInvitation();
    await goto(paths.strand(id), { replaceState: true });
  };
  /** Joining starts at once, while the person checks their name. */
  const start = async () => {
    if (!link) return;
    failure = undefined;
    slow = false;
    const timer = setTimeout(() => { slow = true; }, SLOW_MS);
    let isNew = false;
    const result = await model.join(link, next => { isNew = true; stage = next; })
      .catch((error: unknown) => ({ ok: false as const, kind: 'failed' as const, message: String(error) }));
    clearTimeout(timer);
    if (gone) return;
    if (!result.ok) {
      console.warn(`[score] join failed: ${result.kind}: ${result.message}`);
      failure = result.kind;
      return;
    }
    if (result.manager === 'used') session.notice = strings.join.managerUsed;
    if (isNew) { strandId = result.strandId; await finish(); } else await enter(result.strandId);
  };
  /** Once the name is confirmed and the strand is open, whichever is last. */
  const finish = async () => {
    if (!confirmed || !strandId) return;
    if (!model.profileName()) await model.setProfileName(name);
    const named = await model.strand(strandId)?.setPlayerName(name);
    if (!named || report(named)) await enter(strandId);
    else confirmed = false;
  };
  const confirm = (event: SubmitEvent) => { event.preventDefault(); if (name.trim() && !failure) { confirmed = true; void finish(); } };
  const paste = (event: SubmitEvent) => {
    event.preventDefault();
    link = parseInviteLink(text);
    if (link) { setInvitation(text.trim()); void start(); }
  };
  void start();
</script>

<Header title={link?.strandName ? strings.join.joining(link.strandName) : strings.join.title} back={paths.home} />
<main class="page">
  {#if link}
    <div aria-live="polite">
      {#if failure}<p class="banner warning">{strings.join.errors[failure]}</p>
      {:else}<p class="muted">{strandId ? strings.join.ready : stage === 'opening' ? strings.join.opening : strings.join.connecting}</p>{/if}
      {#if slow && !strandId && !failure}<p class="muted">{strings.join.slow}</p>{/if}
    </div>
    <form class="stack" onsubmit={confirm}>
      <label class="field">{strings.join.nameLabel}<input bind:value={name} maxlength="40" autocomplete="given-name" disabled={confirmed} /></label>
      <p class="muted small">{strings.join.nameNote}</p>
      {#if failure}<button class="button primary" type="button" onclick={start}>{strings.common.tryAgain}</button>
      {:else}<button class="button primary" disabled={confirmed || !name.trim()}>{strings.join.enter}</button>{/if}
    </form>
  {:else}
    {#if failure}<p class="banner warning">{strings.join.errors[failure]}</p>{/if}
    <p>{strings.web.joinHint}</p>
    <form class="stack" onsubmit={paste}>
      <label class="field">{strings.web.joinLink}<input bind:value={text} autocomplete="off" spellcheck="false" /></label>
      {#if text.trim() && !parseInviteLink(text)}<p class="muted small">{strings.join.notInvitation}</p>{/if}
      <button class="button primary" disabled={!parseInviteLink(text)}>{strings.join.open}</button>
    </form>
    <p class="muted small">{strings.web.joinScan}</p>
  {/if}
</main>
