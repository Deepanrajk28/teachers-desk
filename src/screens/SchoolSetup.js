import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, Switch, Image, useWindowDimensions, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '../icons';
import { C, F } from '../theme';
import { Button, Segmented, GlassBg } from '../ui';
import HeaderPreview from '../papers/HeaderPreview';
import { loadSchool, saveSchool, importLogo, removeFile } from '../papers/SchoolStore';

function Card({ title, children }) {
  return (
    <View style={s.card}>
      <GlassBg />
      <Text style={s.cardT}>{title}</Text>
      {children}
    </View>
  );
}

function Label({ children }) {
  return <Text style={s.label}>{children}</Text>;
}

function Input(props) {
  return <TextInput placeholderTextColor="rgba(242,246,243,0.3)" {...props} style={[s.input, props.multiline && { height: 78, textAlignVertical: 'top', paddingTop: 12 }]} />;
}

export default function SchoolSetup({ onBack, onSaved }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [school, setSchool] = useState(null);
  const orig = useRef(null); // logo path that is already saved
  const imported = useRef([]); // logos copied during this session (cleaned up if unused)

  useEffect(() => {
    loadSchool().then((x) => {
      orig.current = x.logoUri;
      setSchool(x);
    });
  }, []);

  if (!school) return <View style={{ flex: 1 }} />;
  const set = (patch) => setSchool((p) => ({ ...p, ...patch }));

  const pickLogo = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.85 });
      if (res.canceled || !res.assets?.length) return;
      const dest = await importLogo(res.assets[0].uri);
      imported.current.push(dest);
      set({ logoUri: dest });
    } catch {
      Alert.alert('Could not add the logo', 'Please try another picture.');
    }
  };

  const cleanup = async (keep) => {
    for (const u of imported.current) if (u !== keep) await removeFile(u);
    imported.current = [];
  };

  const leave = async () => {
    await cleanup(orig.current);
    onBack();
  };

  const save = async () => {
    if (!school.name.trim()) return Alert.alert('School name needed', 'Please type your school name.');
    await saveSchool({ ...school, name: school.name.trim(), subtitle: school.subtitle.trim() });
    if (orig.current && orig.current !== school.logoUri) await removeFile(orig.current);
    await cleanup(school.logoUri);
    onSaved();
  };

  const previewW = width - 40;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 20 }}>
        <View style={s.top}>
          <Pressable onPress={leave} hitSlop={14} style={s.close}>
            <GlassBg />
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={s.h1}>School header</Text>
        </View>
        <HeaderPreview school={school} width={previewW} />
        <Text style={s.hint}>This is how the top of every new paper will look.</Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card title="School details">
          <Label>School name</Label>
          <Input value={school.name} onChangeText={(v) => set({ name: v })} placeholder="e.g. Ramakrishna Mission School" />
          <Label>Second line (optional)</Label>
          <Input value={school.subtitle} onChangeText={(v) => set({ subtitle: v })} placeholder="e.g. (A Unit of ...)" />
          <Label>Address (optional)</Label>
          <Input value={school.address} onChangeText={(v) => set({ address: v })} placeholder="Street, city, PIN" multiline />
          <Label>Contact (optional)</Label>
          <Input value={school.contact} onChangeText={(v) => set({ contact: v })} placeholder="Phone, email" />
        </Card>

        <Card title="Logo">
          <View style={s.logoRow}>
            <View style={s.logoBox}>
              {school.logoUri ? <Image source={{ uri: school.logoUri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <Feather name="image" size={28} color={C.muted} />}
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              <Pressable onPress={pickLogo} style={s.small}>
                <Feather name="upload" size={16} color={C.emerald} />
                <Text style={s.smallT}>{school.logoUri ? 'Change logo' : 'Choose logo'}</Text>
              </Pressable>
              {!!school.logoUri && (
                <Pressable onPress={() => set({ logoUri: null })} style={[s.small, { backgroundColor: 'transparent' }]}>
                  <Feather name="trash-2" size={16} color={C.muted} />
                  <Text style={[s.smallT, { color: C.muted }]}>Remove</Text>
                </Pressable>
              )}
            </View>
          </View>
          <Label>Logo position</Label>
          <Segmented options={[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]} value={school.logoPosition} onChange={(v) => set({ logoPosition: v })} />
          <Label>Logo size</Label>
          <Segmented options={[{ id: 's', label: 'Small' }, { id: 'm', label: 'Medium' }, { id: 'l', label: 'Large' }]} value={school.logoSize} onChange={(v) => set({ logoSize: v })} />
        </Card>

        <Card title="Text style">
          <Label>Name alignment</Label>
          <Segmented options={[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]} value={school.nameAlign} onChange={(v) => set({ nameAlign: v })} />
          <Label>Name size</Label>
          <View style={s.stepper}>
            <Pressable onPress={() => set({ nameSize: Math.max(12, school.nameSize - 1) })} style={s.step}>
              <Feather name="minus" size={20} color={C.text} />
            </Pressable>
            <Text style={s.stepV}>{school.nameSize} pt</Text>
            <Pressable onPress={() => set({ nameSize: Math.min(32, school.nameSize + 1) })} style={s.step}>
              <Feather name="plus" size={20} color={C.text} />
            </Pressable>
          </View>
          <View style={s.switchRow}>
            <Text style={s.switchT}>Bold</Text>
            <Switch value={school.nameBold} onValueChange={(v) => set({ nameBold: v })} trackColor={{ false: 'rgba(242,246,243,0.18)', true: C.emeraldSoft }} thumbColor={school.nameBold ? C.emerald : '#9AA9A1'} />
          </View>
          <View style={s.switchRow}>
            <Text style={s.switchT}>CAPITAL LETTERS</Text>
            <Switch value={school.nameUpper} onValueChange={(v) => set({ nameUpper: v })} trackColor={{ false: 'rgba(242,246,243,0.18)', true: C.emeraldSoft }} thumbColor={school.nameUpper ? C.emerald : '#9AA9A1'} />
          </View>
        </Card>

        <Card title="Line and spacing">
          <Label>Line under the header</Label>
          <Segmented options={[{ id: 'none', label: 'None' }, { id: 'thin', label: 'Thin' }, { id: 'thick', label: 'Thick' }, { id: 'double', label: 'Double' }]} value={school.separator} onChange={(v) => set({ separator: v })} />
          <Label>Spacing</Label>
          <Segmented options={[{ id: 'compact', label: 'Compact' }, { id: 'normal', label: 'Normal' }, { id: 'roomy', label: 'Roomy' }]} value={school.spacing} onChange={(v) => set({ spacing: v })} />
        </Card>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        <Button label="Save school header" variant="saffron" onPress={save} disabled={!school.name.trim()} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  close: { overflow: 'hidden', width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: F.sansBold, fontSize: 26, color: C.text },
  hint: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 8, textAlign: 'center' },
  card: { overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 28, padding: 20, marginBottom: 16 },
  cardT: { fontFamily: F.sansBold, fontSize: 19, color: C.text },
  label: { fontFamily: F.sansMed, fontSize: 14, color: C.muted, marginTop: 16, marginBottom: 8 },
  input: { height: 50, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 16, fontFamily: F.sans, fontSize: 16, color: C.text },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 },
  logoBox: { width: 84, height: 84, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 6 },
  small: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 42, paddingHorizontal: 16, borderRadius: 21, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(43,190,133,0.3)' },
  smallT: { fontFamily: F.sansBold, fontSize: 14, color: C.emerald },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  stepV: { fontFamily: F.sansBold, fontSize: 20, color: C.text, minWidth: 70, textAlign: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  switchT: { fontFamily: F.sansMed, fontSize: 16, color: C.text },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(4,19,15,0.92)', paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line },
});