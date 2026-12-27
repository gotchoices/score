import { strings } from '@score/resources';
import React from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt, useColors } from '../ui';

/** A panel that slides up from the bottom, within reach of a thumb. It stays above the keyboard. */
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={[styles.scrim, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel={strings.common.close} accessibilityRole="button" />
        <View style={[styles.panel, { backgroundColor: c.background }]} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]} keyboardShouldPersistTaps="handled">
            <View style={styles.top}>
              <Txt tone="heading" style={styles.title}>{title}</Txt>
              <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}><Txt color={c.accent}>{strings.common.close}</Txt></Pressable>
            </View>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { flex: 1, minHeight: 60 },
  panel: { borderTopLeftRadius: 20, borderTopRightRadius: 20, flexShrink: 1 },
  content: { padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, marginTop: 0 },
});
