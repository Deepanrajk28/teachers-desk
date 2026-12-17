import React from 'react';
import { Pressable, Text, View, Image, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import Feather from './icons';
import { C, F } from './theme';

// Photo behind a screen, graded green, with a dark fade so text stays easy to read.
// blur: 0 for lists, 4-8 for busy screens (forms, editor). dim: 0.3 light ... 0.8 dark.
export function Backdrop({ source, blur = 0, dim = 0.45 }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={source} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={blur} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#06130D" stopOpacity={dim * 0.55} />
            <Stop offset="0.5" stopColor="#06130D" stopOpacity={dim * 0.8} />
            <Stop offset="1" stopColor="#06130D" stopOpacity={Math.min(dim + 0.3, 0.95)} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}

export function Button({ label, onPress, variant = 'ink', icon, disabled, style }) {
  const primary = variant === 'saffron';
  const bg = variant === 'ink' ? C.surfaceUp : primary ? C.emerald : 'transparent';
  const fg = primary ? C.onAccent : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: 'rgba(255,255,255,0.18)' }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.88 : 1, borderWidth: variant === 'ghost' ? 1.5 : variant === 'ink' ? 1 : 0, borderColor: C.line },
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

// Glass layer: a soft light sheen from the top edge, like light on frosted glass.
export function GlassBg() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.13" />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.015" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sheen)" />
      </Svg>
    </View>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      <GlassBg />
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
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: 'rgba(233,240,228,0.09)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={name} size={size * 0.46} color={C.emerald} />
    </View>
  );
}

const s = StyleSheet.create({
  seg: { overflow: 'hidden', flexDirection: 'row', backgroundColor: C.surface, borderRadius: 24, padding: 5, borderWidth: 1, borderColor: C.line },
  segItem: { flex: 1, height: 42, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)' },
  segT: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  btn: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnT: { fontFamily: F.sansBold, fontSize: 16, letterSpacing: 0.2 },
  pill: { paddingHorizontal: 12, height: 28, borderRadius: 14, justifyContent: 'center', alignSelf: 'flex-start' },
  pillT: { fontFamily: F.sansBold, fontSize: 13 },
});