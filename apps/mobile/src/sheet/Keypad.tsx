import { strings } from '@score/resources';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Txt, useColors } from '../ui';
import { Popup } from './Popup';

const MAX_DIGITS = 9;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '±', '0', '⌫'];

/** Enters a whole number, positive or negative, with no system keyboard to wait for. */
export function Keypad({ title, points, totalWithout, onSave, onClose }: {
  title: string;
  /** The score being changed, or null for a new one. */
  points: number | null;
  /** The player's total without this score. */
  totalWithout: number;
  onSave: (points: number) => Promise<void>;
  onClose: () => void;
}) {
  const c = useColors();
  const [digits, setDigits] = useState(points === null ? '' : String(Math.abs(points)));
  const [negative, setNegative] = useState((points ?? 0) < 0);
  const [untouched, setUntouched] = useState(points !== null);
  const [busy, setBusy] = useState(false);
  const value = digits === '' ? null : Number(digits) * (negative ? -1 : 1) || 0;

  const press = (key: string) => {
    if (key === '±') { setNegative(!negative); return; }
    if (key === '⌫') { setDigits(digits.slice(0, -1)); setUntouched(false); return; }
    // The first digit replaces the old score rather than adding to it.
    const next = untouched || digits === '0' ? key : digits + key;
    if (next.length <= MAX_DIGITS) setDigits(next);
    setUntouched(false);
  };
  const save = async () => {
    if (value === null) return;
    setBusy(true);
    try { await onSave(value); } finally { setBusy(false); }
  };
  const label = (key: string) => (key === '±' ? strings.entry.plusMinus : key === '⌫' ? strings.entry.backspace : key);

  return (
    <Popup title={title} onClose={onClose}>
      <Txt center style={styles.value} accessibilityLiveRegion="polite" testID="entry-value" maxFontSizeMultiplier={1.3}>
        {`${negative ? '−' : ''}${digits || (negative ? '' : ' ')}`}
      </Txt>
      <Txt tone="small" muted center>{value === null ? ' ' : strings.entry.total(totalWithout + value)}</Txt>
      <View style={styles.keys}>
        {KEYS.map(key => (
          <Pressable key={key} accessibilityRole="button" accessibilityLabel={label(key)} onPress={() => press(key)} testID={`key-${key}`}
            style={({ pressed }) => [styles.key, { backgroundColor: pressed ? c.mine : c.surface, borderColor: c.border }]}>
            <Txt style={styles.keyText} maxFontSizeMultiplier={1.3}>{key}</Txt>
          </Pressable>
        ))}
      </View>
      <Button label={strings.entry.save} busy={busy} disabled={value === null || value === points} onPress={() => { void save(); }} testID="entry-save" />
    </Popup>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'] },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: { flexBasis: '31%', flexGrow: 1, minHeight: 56, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 24, fontWeight: '600' },
});
