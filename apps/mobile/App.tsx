import type { ScoreModel } from '@score/core';
import React, { useEffect, useState } from 'react';
import { Linking, StatusBar, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createPhoneModel } from './src/host/model';
import { ModelProvider } from './src/model';
import { Navigation } from './src/navigation';
import { sampleModel } from './src/sample';
import { useColors } from './src/ui';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const c = useColors();
  const [ready, setReady] = useState<{ model: ScoreModel; link: string | null }>();

  useEffect(() => {
    void (async () => {
      const link = (await Linking.getInitialURL().catch(() => null)) ?? null;
      const model = await sampleModel(link) ?? createPhoneModel();
      await model.load();
      setReady({ model, link });
      // A failure is shown on every screen, with a way to try again.
      model.start().catch((error: unknown) => console.warn('[score] Sereus did not start:', error));
    })();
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
