import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import Feather from './icons';
import { C, F } from './theme';

export function Button({ label, onPress, variant = 'ink', icon, disabled, style }) {
  const bg = variant === 'ink' ? C.surfaceUp : variant === 'saffron' ? C.emerald : 'transparent';
  const fg = variant === 'saffron' ? C.onAccent : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: 'rgba(255,255,255,0.18)' }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.88 : 1, borderWidth: variant === 'ghost' ? 1.5 : 0, borderColor: C.line },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[s.btnT, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = 'saffron', style }) {
  const bg = tone === 'saffron' ? C.emerald : tone === 'soft' ? C.emeraldSoft : 'rgba(255,255,255,0.14)';
  const fg = tone === 'saffron' ? C.onAccent : tone === 'soft' ? C.emerald : C.text;
  return (
    <View style={[s.pill, { backgroundColor: bg }, style]}>
      <Text style={[s.pillT, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} style={[s.segItem, on && s.segOn]}>
            <Text style={[s.segT, on && { color: C.emerald, fontFamily: F.sansBold }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function IconTile({ name, size = 46 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: 'rgba(242,246,243,0.07)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={name} size={size * 0.46} color={C.emerald} />
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: 24, padding: 5, borderWidth: 1, borderColor: C.line },
  segItem: { flex: 1, height: 42, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(43,190,133,0.35)' },
  segT: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  btn: { height: 54, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnT: { fontFamily: F.sansBold, fontSize: 16, letterSpacing: 0.2 },
  pill: { paddingHorizontal: 12, height: 28, borderRadius: 14, justifyContent: 'center', alignSelf: 'flex-start' },
  pillT: { fontFamily: F.sansBold, fontSize: 13 },
});
