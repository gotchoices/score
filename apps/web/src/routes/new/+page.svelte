<script lang="ts">
  import { goto } from '$app/navigation';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { live, report } from '$lib/session.svelte';

  let name = $state('');
  let busy = $state(false);
  const create = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    busy = true;
    const created = await live().createStrand(name);
    busy = false;
    if (report(created) && created.ok) await goto(paths.invite(created.value), { replaceState: true });
  };
</script>

<Header title={strings.newStrand.title} back={paths.home} />
<main class="page">
  <form class="stack" onsubmit={create}>
    <label class="field">{strings.newStrand.label}<input bind:value={name} maxlength="60" placeholder={strings.newStrand.placeholder} disabled={busy} /></label>
    <p class="muted small">{strings.newStrand.note}</p>
    <button class="button primary" disabled={busy || !name.trim()}>{busy ? strings.newStrand.creating : strings.newStrand.create}</button>
  </form>
</main>
