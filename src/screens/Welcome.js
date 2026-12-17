import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button, Backdrop } from '../ui';

const SAMPLE = ['PH', 'AS', 'SK', 'DK', 'GB', 'EM'];

export default function Welcome({ onDone }) {
  const insets = useSafeAreaInsets();
  const [val, setVal] = useState('');
  const ok = val.length >= 2;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Backdrop source={require('../../assets/bg_sun.jpg')} dim={0.3} />
      <View style={{ flex: 1, paddingTop: insets.top + 30, paddingHorizontal: 26 }}>
        <Image source={require('../../assets/logo_tile.png')} style={s.logo} />
        <Text style={s.brand}>Teachers Desk</Text>
        <Text style={s.title}>Tomorrow’s duty, never a surprise.</Text>
        <Text style={s.sub}>Upload the monthly chart once. We find your days and remind you the evening before.</Text>
        <View style={s.chips}>
          {SAMPLE.map((t) => {
            const hit = val && t === val;
            return (
              <View key={t} style={[s.chip, hit && s.chipHit]}>
                <Text style={[s.chipT, hit && s.chipTHit]}>{t}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[s.sheet, { paddingBottom: insets.bottom + 22 }]}>
        <Text style={s.label}>Your initial on the chart</Text>
        <TextInput
          value={val}
          onChangeText={(t) => setVal(t.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3))}
          placeholder="DK"
          placeholderTextColor="rgba(233,240,228,0.3)"
          autoCapitalize="characters"
          maxLength={3}
          style={s.input}
        />
        <Text style={s.hint}>You can change this any time in Settings.</Text>
        <Button label="Continue" variant="saffron" disabled={!ok} onPress={() => onDone(val)} style={{ marginTop: 18, borderRadius: 27 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 16 },
  brand: { fontFamily: F.serif, fontSize: 30, color: C.text },
  title: { fontFamily: F.serif, fontSize: 34, lineHeight: 40, color: C.text, marginTop: 20 },
  sub: { fontFamily: F.sans, fontSize: 16, lineHeight: 24, color: C.muted, marginTop: 12, maxWidth: 330 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24, maxWidth: 300 },
  chip: { width: 86, height: 44, borderRadius: 22, backgroundColor: 'rgba(7,20,14,0.55)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  chipHit: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipT: { fontFamily: F.sansMed, fontSize: 16, color: C.muted, letterSpacing: 1 },
  chipTHit: { color: C.onAccent, fontFamily: F.sansBold },
  sheet: { backgroundColor: 'rgba(10,30,21,0.93)', borderTopLeftRadius: 36, borderTopRightRadius: 36, borderWidth: 1, borderColor: C.line, paddingHorizontal: 26, paddingTop: 26 },
  label: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  input: { fontFamily: F.sansBold, fontSize: 48, color: C.text, letterSpacing: 6, paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: C.emerald, marginTop: 6 },
  hint: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 10 },
});