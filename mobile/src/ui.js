import { createElement as h, useRef, useState } from 'react';
import { Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './theme.js';

export const layout = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 }
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 18, gap: 16, width: '100%', maxWidth: 620, alignSelf: 'center' },
  panel: { padding: 16, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, gap: 10 },
  text: { color: colors.text, fontSize: 15 },
  title: { fontWeight: '800', fontSize: 27 },
  heading: { fontWeight: '700', fontSize: 17 },
  muted: { color: colors.muted },
  accent: { color: colors.accent },
  button: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceLight },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  danger: { borderColor: colors.danger },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.72 },
  buttonText: { fontWeight: '700', textAlign: 'center' },
  input: { backgroundColor: colors.background, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    minHeight: 48, paddingHorizontal: 13, paddingVertical: 10, color: colors.text, fontSize: 16 },
  field: { gap: 6 },
  chip: { borderRadius: 24 },
  sheet: { flex: 1, backgroundColor: colors.background },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingVertical: 10 }
});

export function Txt({ children, kind, style, ...props }) {
  return h(Text, { style: [styles.text, styles[kind], style], ...props }, children);
}

export function Title({ eyebrow, children }) {
  return h(View, { style: { gap: 3 } },
    eyebrow && h(Txt, { kind: 'accent' }, eyebrow),
    h(Txt, { kind: 'title', accessibilityRole: 'header' }, children));
}

export function Panel({ children, style }) {
  return h(View, { style: [styles.panel, style] }, children);
}

export function Button({ label, onPress, primary = false, danger = false, disabled = false, selected, icon }) {
  return h(Pressable, {
    accessibilityRole: 'button', accessibilityLabel: label, accessibilityState: { disabled, selected }, disabled, onPress,
    style: ({ pressed }) => [styles.button, icon && layout.row, selected !== undefined && styles.chip, (primary || selected) && styles.primary,
      danger && styles.danger, disabled && styles.disabled, pressed && styles.pressed]
  }, icon, h(Txt, { style: [styles.buttonText, (primary || selected) && { color: colors.background }, danger && { color: colors.danger }] }, label));
}

export function Field({ label, ...props }) {
  return h(View, { style: styles.field },
    h(Txt, { kind: 'heading' }, label),
    h(TextInput, { accessibilityLabel: label, placeholderTextColor: colors.muted, style: styles.input, ...props }));
}

export function Choices({ label, options, value, onChange }) {
  return h(View, { style: styles.field },
    h(Txt, { kind: 'heading' }, label),
    h(View, { style: layout.wrap }, options.map(([id, text]) =>
      h(Button, { key: id, label: text, selected: id === value, onPress: () => onChange(id) }))));
}

export function ErrorText({ children }) {
  return children ? h(Txt, { accessibilityRole: 'alert', style: { color: colors.danger } }, children) : null;
}

export function Screen({ children, onRefresh, refreshing = false }) {
  return h(ScrollView, {
    style: styles.screen, contentContainerStyle: styles.content, keyboardShouldPersistTaps: 'handled',
    automaticallyAdjustKeyboardInsets: Platform.OS === 'ios',
    refreshControl: onRefresh ? h(RefreshControl, { onRefresh, refreshing, tintColor: colors.accent, colors: [colors.accent] }) : undefined
  }, children);
}

export function Sheet({ visible, onClose, children }) {
  return h(Modal, { visible, onRequestClose: onClose, animationType: 'slide', presentationStyle: 'fullScreen' },
    h(SafeAreaView, { style: styles.sheet }, h(Screen, null, children)));
}

export function Detail({ label, value }) {
  return h(View, { style: [layout.between, styles.line] },
    h(Txt, { kind: 'muted', style: layout.grow }, label),
    h(Txt, { style: { flexShrink: 1, textAlign: 'right' } }, value));
}

export function useAction() {
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, error, clear: () => setError(''), run };
}
