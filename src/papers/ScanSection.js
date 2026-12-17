import React, { useMemo, useState } from 'react';
import { View, Text, Image, ScrollView, Pressable, Modal, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Input, Chips, Link, Label } from './FormBits';
import CropEditor from './CropEditor';
import { readAny } from './GeminiRead';
import GeminiSetup from './GeminiSetup';
import { parsePaper, kindOfSection, KINDS } from './ParsePaper';
import { prepare, keepPage } from './ScanUtil';
import { marksLabel, typeOf, unitsOf } from './PaperModel';

// Scan ONE section of the handwritten paper: crop it, choose its type, check the text, add it.
export default function ScanSection({ pages, sections = [], onAdd, onClose }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState('pick'); // pick | reading | check
  const [crop, setCrop] = useState(null);
  const [kind, setKind] = useState('auto');
  const [cont, setCont] = useState(true);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [newPages, setNewPages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const [engine, setEngine] = useState('');
  const [setup, setSetup] = useState(false);
  const all = [...pages, ...newPages];

  const take = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera is off', 'Allow the camera in phone settings, or choose from the gallery.');
    add(await ImagePicker.launchCameraAsync({ quality: 1 }));
  };
  const gallery = async () => add(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }));
  const add = async (res) => {
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    try {
      const kept = await keepPage(await prepare(res.assets[0]));
      setNewPages((p) => [...p, kept]);
      setCrop(kept);
    } catch {
      Alert.alert('Could not add the photo', 'Please try again.');
    }
    setBusy(false);
  };

  const read = async (page) => {
    setCrop(null);
    setStep('reading');
    setLast(page);
    const out = await readAny(page);
    const rows = out.rows;
    setEngine(out.engine);
    const msg = out.note;
    setKind('auto');
    setCont(true);
    setText(rows.join('\n'));
    setNote(msg || (rows.length ? '' : 'No text was found. You can type the lines below yourself.'));
    setStep('check');
  };

  const result = useMemo(() => {
    if (step !== 'check') return null;
    try {
      const lines = text.split('\n');
      const probe = parsePaper([lines], { single: true, lead: true, kind });
      const canCont = sections.length > 0 && probe.lead.length > 0;
      const useCont = canCont && cont;
      let main;
      if (useCont) main = probe;
      else if (probe.lead.length) main = parsePaper([['I Section', ...lines]], { single: true, kind });
      else main = parsePaper([lines], { single: true, kind });
      let contInfo = null;
      if (useCont) {
        const target = sections[sections.length - 1];
        const lr = parsePaper([[`I ${target.title || 'Section'} (${target.scanTotal || 5})`, ...probe.lead]], { single: true, kind: kind === 'auto' ? kindOfSection(target) : kind });
        contInfo = { target, questions: lr.sections[0]?.questions || [], warnings: lr.warnings };
      }
      return { sections: main.sections, warnings: [...main.warnings, ...(contInfo?.warnings || [])], canCont, contInfo };
    } catch {
      return { sections: [], warnings: ['Could not understand the text.'], canCont: false, contInfo: null };
    }
  }, [text, kind, step, cont, sections]);

  const done = () => {
    const contQs = result?.contInfo?.questions || [];
    if (!result?.sections.length && !contQs.length) return Alert.alert('Nothing to add', 'Type the section heading and its lines first.');
    onAdd(result.sections, newPages, contQs.length ? { sectionId: result.contInfo.target.id, questions: contQs } : null);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#04130F', paddingTop: insets.top + 8 }}>
        <View style={s.head}>
          <Text style={s.title}>Scan a section</Text>
          <Link label="Close" onPress={onClose} />
        </View>

        {step === 'pick' && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }}>
            <Text style={s.sub}>Choose the page, then crop only one section, such as "Match the following" with its lines.</Text>
            <Link label="Gemini setup (better reading)" onPress={() => setSetup(true)} />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
              <Pressable onPress={take} disabled={busy} style={s.add}><Text style={s.addT}>Take photo</Text></Pressable>
              <Pressable onPress={gallery} disabled={busy} style={s.add}><Text style={s.addT}>From gallery</Text></Pressable>
            </View>
            {busy && <ActivityIndicator color={C.emerald} style={{ marginTop: 14 }} />}
            {!!all.length && <Text style={s.label}>Or use a page you already scanned</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {all.map((p, i) => (
                <Pressable key={p.id || i} onPress={() => setCrop(p)} style={s.page}>
                  <Image source={{ uri: p.uri }} resizeMode="contain" style={{ width: 100, height: Math.min(140, 100 * (p.height / p.width)) }} />
                  <Text style={s.pageT}>Page {i + 1}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}

        {step === 'reading' && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
            <ActivityIndicator color={C.emerald} size="large" />
            <Text style={[s.sub, { marginTop: 14 }]}>Reading the section...</Text>
            <Text style={[s.hint, { textAlign: 'center' }]}>Gemini can take up to a minute.</Text>
          </View>
        )}

        {step === 'check' && (
          <>
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
              <Text style={s.engine}>{engine === 'gemini' ? 'Read with Gemini' : engine === 'phone' ? 'Read with the phone reader' : 'Not read automatically'}</Text>
              {!!note && <Text style={s.warn}>{note}</Text>}
              <View style={{ flexDirection: 'row', gap: 22 }}>
                <Link label="Gemini setup" onPress={() => setSetup(true)} />
                {!!last && <Link label="Read again" onPress={() => read(last)} />}
              </View>
              <Label>What kind of section is this?</Label>
              <Chips options={KINDS} value={kind} onChange={setKind} />
              <Label>Text read from the photo (fix mistakes here)</Label>
              <Input multiline value={text} onChangeText={setText} style={{ minHeight: 170 }} autoCorrect={false} />
              <Text style={s.hint}>You can crop several sections together. Each heading, like "Match the following (5)", starts a new section. One question per line. Use a tab or " - " between the two sides of a match.</Text>

              {!!result?.canCont && (
                <>
                  <Label>The first lines have no heading</Label>
                  <Chips options={[{ id: 'yes', label: 'Continue the previous section' }, { id: 'no', label: 'Make a new section' }]} value={cont ? 'yes' : 'no'} onChange={(v) => setCont(v === 'yes')} />
                </>
              )}
              <View style={s.summary}>
                {!!result?.contInfo && (
                  <View style={{ marginBottom: 10 }}>
                    <Text style={s.sumT}>Continues: {result.contInfo.target.title || 'previous section'}</Text>
                    <Text style={s.sumS}>Adds {result.contInfo.questions.reduce((n, q) => n + unitsOf(q), 0)} more item(s)</Text>
                  </View>
                )}
                {(result?.sections || []).map((sec) => (
                  <View key={sec.id} style={{ marginBottom: 10 }}>
                    <Text style={s.sumT}>{sec.title || 'Section'}</Text>
                    <Text style={s.sumS}>{typeOf(sec.questions.find((q) => !['passage', 'heading'].includes(q.type))?.type || 'short').label} · {sec.questions.reduce((n, q) => n + unitsOf(q), 0)} item(s){marksLabel(sec) ? ` · marks ${marksLabel(sec)}` : ''}</Text>
                  </View>
                ))}
                {!result?.sections?.length && !result?.contInfo && <Text style={s.sumT}>No section yet</Text>}
                {(result?.warnings || []).map((w, i) => <Text key={i} style={s.sumW}>• {w}</Text>)}
              </View>
              <Text style={s.hint}>After adding, tap any question in the paper to fix it. For pictures, open the question and use Add picture, then cut it from your scanned page.</Text>
            </ScrollView>
            <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
              <Button label="Choose another crop" onPress={() => setStep('pick')} style={{ flex: 1 }} />
              <Button label="Add section" variant="saffron" onPress={done} style={{ flex: 1 }} />
            </View>
          </>
        )}

        {setup && <GeminiSetup onClose={() => setSetup(false)} />}
        {crop && <CropEditor page={crop} onCancel={() => setCrop(null)} onDone={read} />}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  title: { fontFamily: F.sansBold, fontSize: 22, color: C.text },
  sub: { fontFamily: F.sans, fontSize: 14, color: C.muted, lineHeight: 20 },
  add: { flex: 1, height: 52, borderRadius: 26, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(43,190,133,0.3)', alignItems: 'center', justifyContent: 'center' },
  addT: { fontFamily: F.sansBold, fontSize: 15, color: C.emerald },
  label: { fontFamily: F.sansBold, fontSize: 14, color: C.text, marginTop: 22, marginBottom: 10 },
  page: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: 8 },
  pageT: { fontFamily: F.sans, fontSize: 12, color: C.muted, marginTop: 4 },
  engine: { fontFamily: F.sansBold, fontSize: 13, color: C.emerald, marginBottom: 6 },
  warn: { fontFamily: F.sans, fontSize: 13, color: C.text, lineHeight: 19, padding: 12, borderRadius: 12, backgroundColor: 'rgba(255,184,77,0.12)', borderWidth: 1, borderColor: 'rgba(255,184,77,0.45)', marginBottom: 6 },
  hint: { fontFamily: F.sans, fontSize: 12.5, color: C.muted, lineHeight: 18, marginTop: 8 },
  summary: { marginTop: 16, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  sumT: { fontFamily: F.sansBold, fontSize: 16, color: C.text },
  sumS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 3 },
  sumW: { fontFamily: F.sans, fontSize: 12.5, color: '#FFD08A', marginTop: 5, lineHeight: 18 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: 'rgba(4,19,15,0.95)' },
});