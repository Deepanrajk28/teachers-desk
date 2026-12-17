import React, { useState } from 'react';
import { View, Text, Image, ScrollView, Pressable, Alert, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import Feather from '../icons';
import { C, F } from '../theme';
import { Button, GlassBg } from '../ui';
import { Label, Input, Chips, Link } from '../papers/FormBits';
import CropEditor from '../papers/CropEditor';
import { prepare } from '../papers/ScanUtil';
import { readAny } from '../papers/GeminiRead';
import GeminiSetup from '../papers/GeminiSetup';
import { parsePaper } from '../papers/ParsePaper';
import { CLASSES, newPaper, uid } from '../papers/PaperModel';
import { loadSchool } from '../papers/SchoolStore';
import { savePaper, snapshotHeader } from '../papers/PaperStore';

const EXAMS = ['Summative Assessment - I', 'Summative Assessment - II', 'Summative Assessment - III'];

function defaultYear() {
  const d = new Date();
  const y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${y + 1}`;
}

export default function ScanPaper({ onBack, onDone }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState('pages'); // pages | details
  const [pages, setPages] = useState([]);
  const [cropId, setCropId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [setup, setSetup] = useState(false);
  const [info, setInfo] = useState({ cls: '', subject: '', exam: EXAMS[0], year: defaultYear(), totalMarks: '', duration: '', instructions: '' });
  const set = (patch) => setInfo((p) => ({ ...p, ...patch }));
  const cropping = pages.find((p) => p.id === cropId);

  const addFrom = async (result, openCrop) => {
    if (result.canceled || !result.assets?.length) return;
    setBusy(true);
    try {
      const added = [];
      for (const a of result.assets) added.push(await prepare(a));
      setPages((p) => [...p, ...added]);
      if (openCrop) setCropId(added[0].id);
    } catch {
      Alert.alert('Could not add the photo', 'Please try again.');
    }
    setBusy(false);
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera is off', 'Allow the camera in phone settings to take a photo, or choose photos from the gallery instead.');
      return;
    }
    addFrom(await ImagePicker.launchCameraAsync({ quality: 1, exif: false }), true);
  };

  const fromGallery = async () =>
    addFrom(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 1, exif: false }), false);

  const move = (i, d) => setPages((p) => {
    const j = i + d;
    if (j < 0 || j >= p.length) return p;
    const n = [...p];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const remove = (id) => setPages((p) => p.filter((x) => x.id !== id));

  const total = parseFloat(info.totalMarks);
  const ok = info.cls && info.subject.trim() && info.exam.trim() && info.year.trim() && total > 0;

  const create = async (autoRead) => {
    setBusy(true);
    try {
      // Keep the finished pages in the app's own folder so they are not lost.
      const dir = `${FileSystem.documentDirectory}scans/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      const kept = [];
      for (const p of pages) {
        const dest = `${dir}${uid()}.jpg`;
        await FileSystem.copyAsync({ from: p.uri, to: dest });
        kept.push({ ...p, uri: dest });
      }
      const clean = { ...info, subject: info.subject.trim(), exam: info.exam.trim(), totalMarks: total };
      // Read the handwriting on the phone. If that fails the paper is still created, just empty.
      let sections = [];
      let notes = [];
      if (autoRead) setProgress({ d: 0, t: kept.length });
      if (autoRead) {
        const rows = [];
        for (let i = 0; i < kept.length; i++) {
          setProgress({ d: i, t: kept.length });
          const out = await readAny(kept[i]);
          rows.push(out.rows);
          if (out.note && !notes.includes(out.note)) notes.push(out.note);
        }
        const r = parsePaper(rows);
        sections = r.sections;
        notes = [...notes, ...r.warnings];
      }
      const paper = { ...newPaper(await snapshotHeader(await loadSchool()), clean, 'restart'), sections, scanPages: kept, scanNotes: notes, scanOpen: true };
      await savePaper(paper);
      onDone(paper.id);
    } catch {
      setBusy(false);
      setProgress(null);
      Alert.alert('Could not create the paper', 'Please try again.');
    }
  };

  const thumbW = width - 40 - 36;

  if (progress) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
        <ActivityIndicator color={C.emerald} size="large" />
        <Text style={s.h1}>Reading your pages</Text>
        <Text style={[s.sub, { textAlign: 'center' }]}>Page {Math.min(progress.d + 1, progress.t)} of {progress.t}. Gemini is used if you set it up, otherwise the phone reader.</Text>
      </View>
    );
  }

  if (step === 'details') {
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Link label="‹ Back to pages" onPress={() => setStep('pages')} />
        <Text style={s.h1}>Paper details</Text>
        <Text style={s.sub}>{pages.length} page{pages.length === 1 ? '' : 's'} ready. Your school header is added automatically.</Text>
        <Label>Examination</Label>
        <Chips options={EXAMS} value={info.exam} onChange={(v) => set({ exam: v })} />
        <View style={{ height: 10 }} />
        <Input value={info.exam} onChangeText={(v) => set({ exam: v })} placeholder="Or type another name" />
        <Label>Class</Label>
        <Chips options={CLASSES} value={info.cls} onChange={(v) => set({ cls: v })} />
        <Label>Subject</Label>
        <Input value={info.subject} onChangeText={(v) => set({ subject: v })} placeholder="General Knowledge" />
        <Label>Total marks</Label>
        <Input value={info.totalMarks} onChangeText={(v) => set({ totalMarks: v })} keyboardType="decimal-pad" placeholder="25" />
        <Label>Academic year</Label>
        <Input value={info.year} onChangeText={(v) => set({ year: v })} />
        <Label>Duration (optional)</Label>
        <Input value={info.duration} onChangeText={(v) => set({ duration: v })} placeholder="1 hour" />
        <View style={{ marginTop: 24 }}>
          <Button label="Create paper, then scan sections" variant="saffron" disabled={!ok || busy} onPress={() => create(false)} />
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 8, lineHeight: 19 }}>Best for pictures, boxes and mixed layouts. You crop one section at a time and choose its type.</Text>
          <Button label="Read the whole pages (text papers)" variant="ghost" disabled={!ok || busy} onPress={() => create(true)} style={{ marginTop: 14 }} />
          <Link label="Gemini setup (better reading)" onPress={() => setSetup(true)} />
          {setup && <GeminiSetup onClose={() => setSetup(false)} />}
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 120 }}>
        <Link label="‹ Back" onPress={onBack} />
        <Text style={s.h1}>Handwritten pages</Text>
        <Text style={s.sub}>Take photos or choose them from the gallery. Crop each page, then put them in order.</Text>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Pressable onPress={takePhoto} disabled={busy} style={s.add}>
            <Feather name="camera" size={20} color={C.emerald} />
            <Text style={s.addT}>Take photo</Text>
          </Pressable>
          <Pressable onPress={fromGallery} disabled={busy} style={s.add}>
            <Feather name="image" size={20} color={C.emerald} />
            <Text style={s.addT}>From gallery</Text>
          </Pressable>
        </View>
        {busy && <ActivityIndicator color={C.emerald} style={{ marginTop: 16 }} />}

        {pages.map((p, i) => {
          const h = Math.min(thumbW * (p.height / p.width), 320);
          return (
            <View key={p.id} style={s.card}>
              <GlassBg />
              <Text style={s.pageNo}>Page {i + 1}</Text>
              <Pressable onPress={() => setCropId(p.id)}>
                <Image source={{ uri: p.uri }} resizeMode="contain" style={{ width: thumbW, height: h, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' }} />
              </Pressable>
              <View style={s.row}>
                <Link label="Crop / rotate" onPress={() => setCropId(p.id)} />
                <Link label="↑ Up" onPress={() => move(i, -1)} />
                <Link label="↓ Down" onPress={() => move(i, 1)} />
                <Link label="Remove" onPress={() => remove(p.id)} />
              </View>
            </View>
          );
        })}
        {!pages.length && !busy && <Text style={s.empty}>No pages yet. Add at least one to continue.</Text>}
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Button label={`Next · ${pages.length} page${pages.length === 1 ? '' : 's'}`} variant="saffron" disabled={!pages.length || busy} onPress={() => setStep('details')} />
      </View>

      {cropping && (
        <CropEditor
          page={cropping}
          onCancel={() => setCropId(null)}
          onDone={(np) => { setPages((p) => p.map((x) => (x.id === np.id ? np : x))); setCropId(null); }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { fontFamily: F.serif, fontSize: 30, color: C.text, marginTop: 4 },
  sub: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 20 },
  add: { flex: 1, height: 54, borderRadius: 27, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  addT: { fontFamily: F.sansBold, fontSize: 15, color: C.emerald },
  card: { overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 24, padding: 18, marginTop: 16 },
  pageNo: { fontFamily: F.sansBold, fontSize: 16, color: C.text, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 8 },
  empty: { fontFamily: F.sans, fontSize: 14, color: C.muted, textAlign: 'center', marginTop: 28 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(8,22,15,0.92)' },
});