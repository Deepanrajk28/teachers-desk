import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button } from '../ui';

const SAMPLE = ['PH', 'AS', 'SK', 'DK', 'GB', 'EM', 'EH', 'SP', 'SS'];

export default function Welcome({ onDone }) {
  const insets = useSafeAreaInsets();
  const [val, setVal] = useState('');
  const ok = val.length >= 2;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, paddingTop: insets.top + 36, paddingHorizontal: 28 }}>
        <Text style={s.brand}>Duty Reminder</Text>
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

      <View style={[s.sheet, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={s.label}>Your initial on the chart</Text>
        <TextInput
          value={val}
          onChangeText={(t) => setVal(t.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3))}
          placeholder="DK"
          placeholderTextColor="rgba(242,246,243,0.25)"
          autoCapitalize="characters"
          maxLength={3}
          style={s.input}
        />
        <Text style={s.hint}>You can change this any time in Settings.</Text>
        <Button label="Continue" variant="saffron" disabled={!ok} onPress={() => onDone(val)} style={{ marginTop: 18 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  brand: { fontFamily: F.serifLight, fontSize: 18, color: C.emerald, fontStyle: 'italic' },
  title: { fontFamily: F.serif, fontSize: 40, lineHeight: 46, color: C.text, marginTop: 28 },
  sub: { fontFamily: F.sans, fontSize: 16, lineHeight: 24, color: 'rgba(247,248,251,0.7)', marginTop: 14, maxWidth: 330 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 34, maxWidth: 300 },
  chip: { width: 86, height: 46, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  chipHit: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipT: { fontFamily: F.sansMed, fontSize: 17, color: 'rgba(247,248,251,0.55)', letterSpacing: 1 },
  chipTHit: { color: C.onAccent, fontFamily: F.sansBold },
  sheet: { backgroundColor: C.surface, borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: 28, paddingTop: 28 },
  label: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  input: { fontFamily: F.serif, fontSize: 52, color: C.text, letterSpacing: 6, paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: C.emerald, marginTop: 6 },
  hint: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 10 },
});
