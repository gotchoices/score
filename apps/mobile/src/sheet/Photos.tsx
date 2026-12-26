import type { ScoreStrand } from '@score/core';
import { strings } from '@score/resources';
import { Buffer } from 'buffer';
import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Txt, useColors } from '../ui';

const RETRY_MS = 5000;
/** Photos never change, so each is fetched once in each run of the app. The oldest go when there are many. */
const fetched = new Map<string, string>();
const MOST = 30;

function usePhoto(strand: ScoreStrand, photo: string): string | undefined {
  const [uri, setUri] = useState(fetched.get(photo));
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const bytes = fetched.has(photo) ? null : await strand.photo(photo);
      if (bytes) {
        fetched.set(photo, `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`);
        if (fetched.size > MOST) fetched.delete(fetched.keys().next().value!);
      }
      if (stopped) return;
      if (fetched.has(photo)) setUri(fetched.get(photo));
      else timer = setTimeout(() => { void load(); }, RETRY_MS);
    };
    void load();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [strand, photo]);
  return uri;
}

function Photo({ strand, photo, size }: { strand: ScoreStrand; photo: string; size: 'large' | 'small' }) {
  const c = useColors();
  const uri = usePhoto(strand, photo);
  const [open, setOpen] = useState(false);
  if (!uri) return <Txt tone="small" muted>{strings.score.photoWaiting}</Txt>;
  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={strings.score.photo} onPress={() => setOpen(true)} testID="photo">
        <Image source={{ uri }} style={[size === 'large' ? styles.large : styles.small, { borderColor: c.border }]} />
      </Pressable>
      {open ? (
        <Modal onRequestClose={() => setOpen(false)} animationType="fade" statusBarTranslucent navigationBarTranslucent>
          <Pressable style={styles.full} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel={strings.common.close}>
            <Image source={{ uri }} style={styles.fill} resizeMode="contain" accessibilityLabel={strings.score.photo} />
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

export function Photos({ strand, photos, size }: { strand: ScoreStrand; photos: readonly string[]; size: 'large' | 'small' }) {
  if (!photos.length) return null;
  return <View style={styles.row}>{photos.map(photo => <Photo key={photo} strand={strand} photo={photo} size={size} />)}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  large: { width: 130, height: 130, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  small: { width: 64, height: 64, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
  full: { flex: 1, backgroundColor: '#000000' },
  fill: { flex: 1 },
});
