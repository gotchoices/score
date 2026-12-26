import { strings } from '@score/resources';
import React, { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { type CameraDevice, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { Button, Page, Txt } from '.';

/** Asks for the camera, and shows its children once there is one. Says what to do if it was refused. */
export function CameraAccess({ why, none, children }: { why: string; none: string; children: (device: CameraDevice) => React.ReactNode }) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [refused, setRefused] = useState(false);
  const ask = async () => setRefused(!(await requestPermission()));
  useEffect(() => { if (!hasPermission) void ask(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!hasPermission) {
    return (
      <Page>
        <Txt>{why}</Txt>
        <Button label={refused ? strings.join.openSettings : strings.join.allowCamera}
          onPress={() => { if (refused) void Linking.openSettings(); else void ask(); }} />
      </Page>
    );
  }
  if (!device) return <Page><Txt>{none}</Txt></Page>;
  return <>{children(device)}</>;
}
