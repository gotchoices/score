<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { strings } from '@score/resources';
  import Header from '$lib/components/Header.svelte';
  import { paths } from '$lib/paths';
  import { feedbackData, live, report } from '$lib/session.svelte';

  const id = $derived(page.params['id']!);
  const activityId = $derived(page.params['activity']!);
  const data = feedbackData(() => id, () => activityId);
  let typed = $state<string>();
  const name = $derived(typed ?? data.data?.name ?? '');
  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    const saved = await live().strand(id)?.rename(activityId, name);
    if (saved && report(saved)) await goto(paths.feedback(id, activityId), { replaceState: true });
  };
</script>

<Header title={strings.newGame.renameTitle} back={paths.feedback(id, activityId)} />
<main class="page">
  <form class="stack" onsubmit={save}>
    <label class="field">{strings.newGame.feedbackLabel}<input value={name} oninput={event => { typed = event.currentTarget.value; }} maxlength="60" /></label>
    <button class="button primary" disabled={!name.trim()}>{strings.newGame.save}</button>
  </form>
</main>
