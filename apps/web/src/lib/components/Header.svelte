<script lang="ts">
  import { strings } from '@score/resources';
  import type { Snippet } from 'svelte';

  let { title, back, actions }: { title: string; back?: string; actions?: Snippet } = $props();
</script>

<svelte:head><title>{title ? `${title} · ${strings.appName}` : strings.appName}</title></svelte:head>
<header>
  {#if back}<a href={back} aria-label={strings.web.back}>←</a>{/if}
  <h1>{title}</h1>
  {@render actions?.()}
</header>

<style>
  header { display: flex; align-items: center; gap: 0.75rem; min-height: 56px; padding: 0.4rem 1rem; background: var(--surface); border-bottom: 1px solid var(--border); }
  h1 { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  a { font-size: 1.5rem; line-height: 1; text-decoration: none; padding: 0.5rem; margin-left: -0.5rem; }
</style>
