import { parseInviteLink } from '@score/core';
import { strings } from '@score/resources';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission, useCodeScanner } from 'react-native-vision-camera';
import type { ScreenProps } from '../navigation/types';
import { Button, Page, Txt } from '../ui';

export function Scan({ navigation }: ScreenProps<'Scan'>) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const insets = useSafeAreaInsets();
  const [refused, setRefused] = useState(false);
  const [wrong, setWrong] = useState(false);
  const found = useRef(false);

  const ask = async () => setRefused(!(await requestPermission()));
  useEffect(() => { if (!hasPermission) void ask(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      const link = codes[0]?.value;
      if (!link || found.current) return;
      if (!parseInviteLink(link)) { setWrong(true); return; }
      found.current = true;
      navigation.popTo('Join', { link });
    },
  });

  if (!hasPermission) {
    return (
      <Page>
        <Txt>{strings.join.cameraOff}</Txt>
        <Button label={refused ? strings.join.openSettings : strings.join.allowCamera}
          onPress={() => { if (refused) void Linking.openSettings(); else void ask(); }} />
      </Page>
    );
  }
  if (!device) return <Page><Txt>{strings.join.noCamera}</Txt></Page>;
  // The preview fills the screen because some Android phones show nothing if it is clipped (found in Chat).
  return (
    <View style={styles.screen}>
      <Camera style={StyleSheet.absoluteFill} device={device} isActive codeScanner={codeScanner} />
      <View style={styles.guide} pointerEvents="none"><View style={styles.frame} /></View>
      <View style={[styles.caption, { paddingBottom: 20 + insets.bottom }]}>
        <Txt center color="#ffffff" accessibilityLiveRegion="polite">{wrong ? strings.join.notInvitation : strings.join.pointCamera}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  guide: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 260, height: 260, borderWidth: 3, borderRadius: 16, borderColor: '#ffffff' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
});
