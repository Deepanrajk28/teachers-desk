import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Label, Input, Chips, Link } from '../papers/FormBits';
import { CLASSES, newPaper } from '../papers/PaperModel';
import { loadSchool } from '../papers/SchoolStore';
import { savePaper, loadPaper, snapshotHeader } from '../papers/PaperStore';

function defaultYear() {
  const d = new Date();
  const y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1; // school year starts in June
  return `${y}-${y + 1}`;
}

export default function PaperSetup({ paper, onBack, onDone }) {
  const insets = useSafeAreaInsets();
  const [info, setInfo] = useState(paper ? { ...paper.info, totalMarks: String(paper.info.totalMarks) } : { cls: '', subject: '', exam: '', year: defaultYear(), totalMarks: '', duration: '', instructions: '' });
  const [numbering, setNumbering] = useState(paper?.numbering || 'restart');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setInfo((p) => ({ ...p, ...patch }));
  const total = parseFloat(info.totalMarks);
  const ok = info.cls && info.subject.trim() && info.exam.trim() && info.year.trim() && total > 0;

  const save = async () => {
    setBusy(true);
    const clean = { ...info, subject: info.subject.trim(), exam: info.exam.trim(), totalMarks: total };
    const next = paper
      ? { ...(await loadPaper(paper.id)), info: clean, numbering, updatedAt: Date.now() }
      : newPaper(await snapshotHeader(await loadSchool()), clean, numbering);
    await savePaper(next);
    onDone(next.id);
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
      <Link label="‹ Back" onPress={onBack} />
      <Text style={s.h1}>{paper ? 'Paper details' : 'New question paper'}</Text>
      <Label>Class</Label>
      <Chips options={CLASSES} value={info.cls} onChange={(v) => set({ cls: v })} />
      <Label>Subject</Label>
      <Input value={info.subject} onChangeText={(v) => set({ subject: v })} placeholder="General Knowledge" />
      <Label>Examination name</Label>
      <Input value={info.exam} onChangeText={(v) => set({ exam: v })} placeholder="Summative Assessment - I" />
      <Label>Academic year</Label>
      <Input value={info.year} onChangeText={(v) => set({ year: v })} />
      <Label>Total marks</Label>
      <Input value={info.totalMarks} onChangeText={(v) => set({ totalMarks: v })} keyboardType="decimal-pad" placeholder="25" />
      <Label>Duration (optional)</Label>
      <Input value={info.duration} onChangeText={(v) => set({ duration: v })} placeholder="1 hour" />
      <Label>General instructions (optional)</Label>
      <Input value={info.instructions} onChangeText={(v) => set({ instructions: v })} multiline />
      <Label>Question numbers</Label>
      <Chips options={[{ id: 'restart', label: 'Start at 1 in each section' }, { id: 'continue', label: 'Continue through the paper' }]} value={numbering} onChange={setNumbering} />
      <View style={{ marginTop: 24 }}>
        <Button label={paper ? 'Save details' : 'Open editor'} variant="saffron" disabled={!ok || busy} onPress={save} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({ h1: { fontFamily: F.sansBold, fontSize: 28, color: C.text, marginTop: 4 } });