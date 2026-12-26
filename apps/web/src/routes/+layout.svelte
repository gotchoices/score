<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
  :global(:root) {
    color-scheme: light dark;
    font-family: system-ui, -apple-system, sans-serif;
  }
  :global(body) {
    margin: 0;
  }
</style>
