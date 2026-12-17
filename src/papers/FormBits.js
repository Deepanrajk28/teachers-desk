import React from 'react';
import { View, Text, TextInput, Pressable, Modal, ScrollView, StyleSheet, KeyboardAvoidingView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

export const Label = ({ children }) => <Text style={s.label}>{children}</Text>;

const LAYOUT_KEYS = ['margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'flex', 'flexGrow', 'flexShrink', 'width', 'alignSelf'];

// `bold` adds a small B button: select a word, tap B, and it becomes **word**
// (bold in the preview, PDF and Word). Tap B on a bold word to undo.
export function Input({ style, multiline, bold, ...props }) {
  const sel = React.useRef({ start: 0, end: 0 });
  const field = (extra) => (
    <TextInput
      placeholderTextColor="rgba(233,240,228,0.32)"
      multiline={multiline}
      {...props}
      onSelectionChange={(e) => { sel.current = e.nativeEvent.selection; props.onSelectionChange?.(e); }}
      style={[s.input, multiline && { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }, extra]}
    />
  );
  if (!bold) return field(style);

  const flat = StyleSheet.flatten(style) || {};
  const outer = {};
  const inner = {};
  Object.keys(flat).forEach((k) => (LAYOUT_KEYS.includes(k) ? (outer[k] = flat[k]) : (inner[k] = flat[k])));

  const toggle = () => {
    const v = String(props.value ?? '');
    const a = Math.min(sel.current.start, sel.current.end);
    const b = Math.max(sel.current.start, sel.current.end);
    if (a === b) { Alert.alert('Make a word bold', 'First select the word or words, then tap B.'); return; }
    if (v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') props.onChangeText(v.slice(0, a - 2) + v.slice(a, b) + v.slice(b + 2));
    else props.onChangeText(`${v.slice(0, a)}**${v.slice(a, b)}**${v.slice(b)}`);
  };

  return (
    <View style={outer}>
      {field([inner, { paddingRight: 52 }])}
      <Pressable onPress={toggle} hitSlop={6} style={s.boldBtn}>
        <Text style={s.boldT}>B</Text>
      </Pressable>
    </View>
  );
}

export function Chips({ options, value, onChange }) {
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const id = o.id ?? o;
        const on = id === value;
        return (
          <Pressable key={id} onPress={() => onChange(id)} style={[s.chip, on && s.chipOn]}>
            <Text style={[s.chipT, on && { color: C.onAccent }]}>{o.label ?? o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, onChange, min = 1, max = 30, step = 1 }) {
  const Btn = ({ sign, d }) => (
    <Pressable onPress={() => onChange(Math.min(max, Math.max(min, value + d)))} style={s.step}>
      <Text style={s.stepT}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Btn sign="−" d={-step} />
      <Text style={s.stepV}>{value}</Text>
      <Btn sign="+" d={step} />
    </View>
  );
}

export function Link({ label, onPress }) {
  return (
    <Pressable onPress={onPress} style={s.link}>
      <Text style={s.linkT}>{label}</Text>
    </Pressable>
  );
}

// Bottom sheet used for all contextual editing.
export function Sheet({ title, onClose, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <View style={s.sheet}>
          <View style={s.head}>
            <Text style={s.title}>{title}</Text>
            <Link label="Close" onPress={onClose} />
          </View>
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: F.sansMed, fontSize: 14, color: C.muted, marginTop: 16, marginBottom: 8 },
  input: { minHeight: 50, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 16, fontFamily: F.sans, fontSize: 16, color: C.text },
  boldBtn: { position: 'absolute', right: 8, top: 8, width: 36, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(183,207,156,0.18)', borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)' },
  boldT: { fontFamily: F.sansBold, fontSize: 17, color: C.emerald },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, minWidth: 48, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipT: { fontFamily: F.sansMed, fontSize: 14, color: C.text },
  step: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center' },
  stepT: { fontSize: 24, color: C.text },
  stepV: { fontFamily: F.sansBold, fontSize: 20, color: C.text, minWidth: 44, textAlign: 'center' },
  link: { paddingVertical: 10, paddingHorizontal: 4 },
  linkT: { fontFamily: F.sansBold, fontSize: 15, color: C.emerald },
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { height: '90%', backgroundColor: '#10281B', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, fontFamily: F.sansBold, fontSize: 20, color: C.text },
});