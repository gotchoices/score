/** Keeps the screen on while a component is shown. Browsers let go of this whenever the tab is out of sight. */
export function keepAwake(): void {
  $effect(() => {
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      const held = await navigator.wakeLock?.request('screen').catch(() => undefined);
      if (stopped) void held?.release();
      else lock = held;
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => { stopped = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
  });
}
