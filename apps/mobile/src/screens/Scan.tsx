import { parseInviteLink } from '@score/core';
import { strings } from '@score/resources';
import { isNodeCode } from '@serfab/cadre-client';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCodeScanner } from 'react-native-vision-camera';
import type { ScreenProps } from '../navigation/types';
import { Txt } from '../ui';
import { CameraAccess } from '../ui/CameraAccess';

export function Scan({ navigation, route }: ScreenProps<'Scan'>) {
  const forCadron = route.params?.cadron === true;
  const insets = useSafeAreaInsets();
  const [wrong, setWrong] = useState(false);
  const found = useRef(false);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      const link = codes[0]?.value;
      if (!link || found.current) return;
      if (forCadron ? !isNodeCode(link) : !parseInviteLink(link)) { setWrong(true); return; }
      found.current = true;
      if (forCadron) navigation.popTo('Cadrons', { code: link });
      else navigation.popTo('Join', { link });
    },
  });

  // The preview fills the screen because some Android phones show nothing if it is clipped (found in Chat).
  return (
    <CameraAccess why={strings.join.cameraOff} none={strings.join.noCamera}>
      {device => (
        <View style={styles.screen}>
          <Camera style={StyleSheet.absoluteFill} device={device} isActive codeScanner={codeScanner} />
          <View style={styles.guide} pointerEvents="none"><View style={styles.frame} /></View>
          <View style={[styles.caption, { paddingBottom: 20 + insets.bottom }]}>
            <Txt center color="#ffffff" accessibilityLiveRegion="polite">{forCadron ? (wrong ? strings.cadrons.errors['not-a-code'] : strings.cadrons.pointCamera) : wrong ? strings.join.notInvitation : strings.join.pointCamera}</Txt>
          </View>
        </View>
      )}
    </CameraAccess>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  guide: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 260, height: 260, borderWidth: 3, borderRadius: 16, borderColor: '#ffffff' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
});
