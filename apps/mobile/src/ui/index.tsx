import { type Colors, colors, strings } from '@score/resources';
import { useHeaderHeight } from '@react-navigation/elements';
import React, { useRef } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, type ScrollViewInstance, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, type TextStyle, useColorScheme,
  View, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const useColors = (): Colors => (useColorScheme() === 'dark' ? colors.dark : colors.light);

type Tone = 'title' | 'heading' | 'body' | 'small';

export function Txt({ tone = 'body', muted, color, center, style, ...props }: {
  tone?: Tone; muted?: boolean; color?: string; center?: boolean; style?: StyleProp<TextStyle>; children: React.ReactNode;
  accessibilityLiveRegion?: 'polite'; numberOfLines?: number; maxFontSizeMultiplier?: number; testID?: string; accessibilityLabel?: string;
}) {
  const c = useColors();
  return (
    <Text
      accessibilityRole={tone === 'title' || tone === 'heading' ? 'header' : undefined}
      style={[styles[tone], { color: color ?? (muted ? c.textMuted : c.text) }, center && styles.center, style]}
      {...props}
    />
  );
}

/**
 * A scrolling page. It ends above the keyboard, which newer versions of Android would let cover the footer.
 * `items`: how many things a list has. When it grows, the page moves to the end, where the new one is.
 */
export function Page({ children, footer, items }: { children: React.ReactNode; footer?: React.ReactNode; items?: number }) {
  const list = useRef<ScrollViewInstance>(null);
  const last = useRef(items);
  const grown = useRef(false);
  if (items !== undefined && last.current !== undefined && items > last.current) grown.current = true;
  last.current = items;
  const c = useColors();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={[styles.fill, { backgroundColor: c.background }]}>
      <ScrollView
        ref={list}
        onContentSizeChange={() => { if (grown.current) { grown.current = false; list.current?.scrollToEnd({ animated: true }); } }}
        style={styles.fill}
        contentContainerStyle={[styles.page, { paddingTop: headerHeight ? 16 : 16 + insets.top, paddingBottom: footer ? 16 : 16 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: 12 + insets.bottom, borderColor: c.border }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled, busy, testID }: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'plain' | 'danger'; disabled?: boolean; busy?: boolean; testID?: string;
}) {
  const c = useColors();
  const off = disabled || busy;
  const color = kind === 'primary' ? c.onAccent : kind === 'danger' ? c.danger : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && { backgroundColor: c.accent },
        (kind === 'secondary' || kind === 'danger') && { borderWidth: 1, borderColor: color },
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, note, ...props }: TextInputProps & { label: string; note?: string }) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <Txt>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        {...props}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
      />
      {note ? <Txt tone="small" muted>{note}</Txt> : null}
    </View>
  );
}

/** One of several choices, only one of which is on. */
export function Choices<T extends string>({ label, value, options, onChange, vertical, testID }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; vertical?: boolean; testID?: string;
}) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <Txt>{label}</Txt>
      <View style={[styles.choices, vertical && styles.column, { borderColor: c.border }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map(option => {
          const on = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(option.value)}
              testID={testID && `${testID}-${option.value}`}
              style={[styles.choice, vertical && styles.choiceRow, { backgroundColor: on ? c.accent : c.surface }]}
            >
              <Text style={[styles.buttonText, { color: on ? c.onAccent : c.text }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Row({ title, detail, right, onPress, highlight, testID, children }: {
  title: string; detail?: string | undefined; right?: string | undefined; onPress?: (() => void) | undefined; highlight?: boolean; testID?: string; children?: React.ReactNode;
}) {
  const c = useColors();
  const body = (
    <>
      <View style={styles.rowTop}>
        <View style={styles.fill}>
          <Txt style={styles.bold}>{title}</Txt>
          {detail ? <Txt tone="small" muted>{detail}</Txt> : null}
        </View>
        {right ? <Txt tone="small" muted>{right}</Txt> : null}
        {onPress ? <View aria-hidden importantForAccessibility="no-hide-descendants"><Txt muted>›</Txt></View> : null}
      </View>
      {children}
    </>
  );
  const style: StyleProp<ViewStyle> = [styles.row, { backgroundColor: highlight ? c.mine : c.surface, borderColor: c.border }];
  if (!onPress) return <View style={style} testID={testID}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} testID={testID} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

export function Banner({ text, tone = 'info', action, onAction }: { text: string; tone?: 'info' | 'warning'; action?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.banner, { backgroundColor: tone === 'warning' ? c.mild : c.mine }]} accessibilityLiveRegion="polite">
      <Txt tone="small" style={styles.fill}>{text}</Txt>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}><Txt tone="small" color={c.text} style={styles.link}>{action}</Txt></Pressable>
      ) : null}
    </View>
  );
}

export function Busy({ text }: { text: string }) {
  const c = useColors();
  return (
    <View style={styles.busy} accessibilityLiveRegion="polite">
      <ActivityIndicator color={c.accent} />
      <Txt muted style={styles.shrink}>{text}</Txt>
    </View>
  );
}

export const dateText = (iso: string): string => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
};
export const listNames = (names: readonly string[]): string => names.join(', ') || strings.members.noName;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  bold: { fontWeight: '600' },
  title: { fontSize: 28, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  body: { fontSize: 17 },
  small: { fontSize: 14 },
  link: { fontWeight: '700', textDecorationLine: 'underline' },
  page: { padding: 16, gap: 14 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  button: { minHeight: 50, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
  field: { gap: 6 },
  input: { fontSize: 17, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50 },
  choices: { flexDirection: 'row', borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  column: { flexDirection: 'column' },
  choiceRow: { flex: 0, alignItems: 'flex-start', paddingHorizontal: 14 },
  choice: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: 8 },
  row: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.7 },
  banner: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  busy: { flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center', padding: 12 },
});
