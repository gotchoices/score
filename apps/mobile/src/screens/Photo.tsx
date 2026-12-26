import { strings } from '@score/resources';
import React, { useRef, useState } from 'react';
import { Alert, Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera } from 'react-native-vision-camera';
import { readFile } from '../host/read-file';
import { report, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Txt } from '../ui';
import { CameraAccess } from '../ui/CameraAccess';

/** Takes a photo of the evidence for one version of a score. There is no way to choose an existing picture. */
export function Photo({ navigation, route }: ScreenProps<'Photo'>) {
  const { strandId, activityId, playerId, round, revision } = route.params;
  const model = useModel();
  const insets = useSafeAreaInsets();
  const camera = useRef<Camera>(null);
  const [path, setPath] = useState<string>();
  const [busy, setBusy] = useState(false);

  const failed = (error: unknown) => {
    console.warn('[score] photo:', error);
    Alert.alert(strings.photo.failed);
  };
  const take = async () => {
    setBusy(true);
    try {
      // A picture of the preview is large enough to read a score from, and small enough to send to everyone.
      const taken = await camera.current?.takeSnapshot({ quality: 80 });
      if (taken) setPath(taken.path.replace(/^file:\/\//, ''));
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };
  const use = async () => {
    const strand = model.strand(strandId);
    if (!path || !strand) return;
    setBusy(true);
    try {
      if (report(await strand.addPhoto(activityId, playerId, round, revision, await readFile(path)))) navigation.goBack();
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <CameraAccess why={strings.photo.camera} none={strings.photo.noCamera}>
      {device => (
        <View style={styles.screen}>
          <Camera ref={camera} style={StyleSheet.absoluteFill} device={device} isActive={!path} video />
          {path ? <Image source={{ uri: `file://${path}` }} style={[StyleSheet.absoluteFill, styles.taken]} resizeMode="contain" accessibilityLabel={strings.score.photo} /> : null}
          <View style={[styles.controls, { paddingBottom: 16 + insets.bottom }]}>
            <Txt tone="small" center color="#ffffff">{strings.photo.note}</Txt>
            {path ? (
              <>
                <Button label={busy ? strings.photo.saving : strings.photo.use} busy={busy} onPress={() => { void use(); }} testID="photo-use" />
                <Button label={strings.photo.retake} kind="secondary" disabled={busy} onPress={() => setPath(undefined)} testID="photo-retake" />
              </>
            ) : <Button label={strings.photo.take} busy={busy} onPress={() => { void take(); }} testID="photo-take" />}
          </View>
        </View>
      )}
    </CameraAccess>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  taken: { backgroundColor: '#000000' },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, gap: 10, backgroundColor: 'rgba(0,0,0,0.75)' },
});
