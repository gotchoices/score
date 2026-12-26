import type { ScoreModel } from '@score/core';
import React, { useEffect, useState } from 'react';
import { Linking, StatusBar, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createPhoneModel } from './src/host/model';
import { ModelProvider } from './src/model';
import { Navigation } from './src/navigation';
import { sampleModel } from './src/sample';
import { useColors } from './src/ui';

interface Ready {
  model: ScoreModel;
  /** The link that opened the app, the first time only. */
  link: string | null;
}

/** Android can discard the screen and build it again while the app runs on. Sereus must not start twice. */
let opening: Promise<Ready> | null = null;

async function open(): Promise<Ready> {
  const link = (await Linking.getInitialURL().catch(() => null)) ?? null;
  const model = await sampleModel(link) ?? createPhoneModel();
  await model.load();
  // A failure is shown on every screen, with a way to try again.
  model.start().catch((error: unknown) => console.warn('[score] Sereus did not start:', error));
  return { model, link };
}

export default function App() {
  const dark = useColorScheme() === 'dark';
  const c = useColors();
  const [ready, setReady] = useState<Ready>();

  useEffect(() => {
    let mounted = true;
    const first = !opening;
    opening ??= open();
    void opening.then(({ model, link }) => { if (mounted) setReady({ model, link: first ? link : null }); });
    return () => { mounted = false; };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {ready
        ? <ModelProvider model={ready.model}><Navigation initialLink={ready.link} /></ModelProvider>
        : <View style={{ flex: 1, backgroundColor: c.background }} />}
    </SafeAreaProvider>
  );
}
