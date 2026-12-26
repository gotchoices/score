<script lang="ts">
  import { strings } from '@score/resources';
  import Dialog from './Dialog.svelte';

  let { onuse, onclose }: { onuse: (bytes: Uint8Array) => Promise<void>; onclose: () => void } = $props();
  /** Large enough to read a score from, and small enough to send to everyone. */
  const LONGEST = 1280;
  let video = $state<HTMLVideoElement>();
  let taken = $state.raw<{ url: string; bytes: Uint8Array } | null>(null);
  let problem = $state('');
  let busy = $state(false);

  $effect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new DOMException('No camera here', 'NotFoundError');
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: LONGEST } } });
        if (stopped) { opened.getTracks().forEach(track => track.stop()); return; }
        stream = opened;
        if (video) video.srcObject = opened;
      } catch (error) {
        console.info('[score] camera:', error);
        problem = (error as Error).name === 'NotAllowedError' ? strings.photo.camera : strings.photo.noCamera;
      }
    })();
    return () => { stopped = true; stream?.getTracks().forEach(track => track.stop()); };
  });
  $effect(() => { const url = taken?.url; return () => { if (url) URL.revokeObjectURL(url); }; });

  const take = async () => {
    if (!video?.videoWidth) return;
    const scale = Math.min(1, LONGEST / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => { canvas.toBlob(resolve, 'image/jpeg', 0.8); });
    if (blob) taken = { url: URL.createObjectURL(blob), bytes: new Uint8Array(await blob.arrayBuffer()) };
    else problem = strings.photo.failed;
  };
  const use = async () => {
    if (!taken) return;
    busy = true;
    try { await onuse(taken.bytes); } finally { busy = false; }
  };
</script>

<Dialog title={strings.photo.title} {onclose}>
  {#if problem}<p>{problem}</p>{:else}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={video} autoplay playsinline muted hidden={!!taken}></video>
    {#if taken}<img src={taken.url} alt={strings.score.photo} />{/if}
    <p class="muted small">{strings.photo.note}</p>
    {#if taken}
      <button class="button primary" type="button" disabled={busy} onclick={use}>{busy ? strings.photo.saving : strings.photo.use}</button>
      <button class="button" type="button" disabled={busy} onclick={() => { taken = null; }}>{strings.photo.retake}</button>
    {:else}<button class="button primary" type="button" onclick={take}>{strings.photo.take}</button>{/if}
  {/if}
</Dialog>

<style>
  video, img { width: 100%; max-height: 60dvh; border-radius: 12px; background: #000; object-fit: contain; }
  video[hidden] { display: none; }
</style>
