<script lang="ts" module>
  /** Photos never change, so each is fetched once in each visit. The oldest go when there are many. */
  const fetched = new Map<string, string>();
  const MOST = 30;
</script>

<script lang="ts">
  import type { ScoreStrand } from '@score/core';
  import { strings } from '@score/resources';

  let { strand, photos, small = false }: { strand: ScoreStrand; photos: readonly string[]; small?: boolean } = $props();
  let urls = $state<Record<string, string>>({});
  let open = $state<string | null>(null);

  $effect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      let waiting = false;
      for (const photo of photos) {
        if (!fetched.has(photo)) {
          const bytes = await strand.photo(photo);
          if (bytes) fetched.set(photo, URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: 'image/jpeg' })));
          else waiting = true;
        }
        if (stopped) return;
        const url = fetched.get(photo);
        if (url) urls[photo] = url;
      }
      if (fetched.size > MOST) {
        const oldest = [...fetched.keys()].find(photo => !photos.includes(photo));
        if (oldest) { URL.revokeObjectURL(fetched.get(oldest)!); fetched.delete(oldest); }
      }
      if (waiting) timer = setTimeout(() => { void load(); }, 5000);
    };
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  });
</script>

{#if photos.length}
  <div class="photos">
    {#each photos as photo (photo)}
      {#if urls[photo]}
        <button type="button" aria-expanded={open === photo} onclick={() => { open = open === photo ? null : photo; }}>
          <img src={urls[photo]} alt={strings.score.photo} class={{ small, open: open === photo }} />
        </button>
      {:else}<p class="muted small">{strings.score.photoWaiting}</p>{/if}
    {/each}
  </div>
{/if}

<style>
  .photos { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; }
  button { padding: 0; border: 0; background: none; cursor: zoom-in; }
  img { display: block; width: 8rem; height: 8rem; object-fit: cover; border-radius: 12px; }
  img.small { width: 4rem; height: 4rem; }
  img.open { width: 100%; height: auto; max-height: 70dvh; object-fit: contain; cursor: zoom-out; }
</style>
