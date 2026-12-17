import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Sheet, Label, Input, Chips, Link } from './FormBits';

const TITLES = ['Choose the correct answer', 'Fill in the blanks', 'Match the following', 'Fill in the missing letters', 'Circle the odd one out', 'Write the jumbled words', 'Read the passage and answer the questions', 'Oral', 'Answer the following'];

export default function SectionSheet({ section, autoNumeral, isNew, onSave, onClose, onMove, onDelete }) {
  // sections saved before this option existed count marks per answer
  const [sec, setSec] = useState({ marksMode: 'each', fixedMarks: 0, ...section });
  const [each, setEach] = useState(String(section.marksEach ?? 1));
  const [count, setCount] = useState(String(section.fixedCount ?? 5));
  const [fixed, setFixed] = useState(section.marksMode === 'fixed' ? String(section.fixedMarks ?? 0) : '');
  const set = (patch) => setSec((p) => ({ ...p, ...patch }));
  const isFixed = sec.marksMode === 'fixed';
  const eachNum = parseFloat(each);
  const fixedNum = parseFloat(fixed);
  const countNum = parseFloat(count);
  const formula = sec.fixedFormat === 'formula';
  const preview = formula ? `${countNum || 0}×${eachNum || 0}=${+((countNum || 0) * (eachNum || 0)).toFixed(2)}` : `${fixedNum || 0}`;
  const ok = sec.title.trim() && (isFixed ? (formula ? countNum >= 0 && eachNum >= 0 : fixedNum >= 0) : eachNum >= 0);

  const save = () =>
    onSave({
      ...sec,
      title: sec.title.trim(),
      marksEach: eachNum >= 0 ? eachNum : 1,
      fixedCount: countNum >= 0 ? countNum : 0,
      fixedMarks: formula ? (countNum || 0) * (eachNum || 0) : fixedNum >= 0 ? fixedNum : 0,
    });

  return (
    <Sheet title={isNew ? 'Add section' : 'Edit section'} onClose={onClose}>
      <Label>Section number (leave empty for automatic: {autoNumeral})</Label>
      <Input value={sec.numeral} onChangeText={(v) => set({ numeral: v.toUpperCase() })} placeholder={autoNumeral} autoCapitalize="characters" />
      <Label>Section title</Label>
      <Input value={sec.title} onChangeText={(v) => set({ title: v })} placeholder="e.g. Circle the letter 'O'" multiline />
      <Label>Or pick a common title</Label>
      <Chips options={TITLES} value={sec.title} onChange={(v) => set({ title: v })} />

      <Label>How are marks given?</Label>
      <Chips options={[{ id: 'each', label: 'Marks for each answer' }, { id: 'fixed', label: 'Marks for the whole section' }]} value={sec.marksMode} onChange={(v) => set({ marksMode: v })} />
      {isFixed ? (
        <>
          <Label>How should the marks be printed?</Label>
          <Chips options={[{ id: 'total', label: 'Total only: 5' }, { id: 'formula', label: 'Count × marks = total: 5×1=5' }]} value={formula ? 'formula' : 'total'} onChange={(v) => set({ fixedFormat: v })} />
          {formula ? (
            <>
              <Label>Number of answers</Label>
              <Input value={count} onChangeText={setCount} keyboardType="decimal-pad" placeholder="e.g. 5" />
              <Label>Marks for each answer</Label>
              <Input value={each} onChangeText={setEach} keyboardType="decimal-pad" placeholder="e.g. 1" />
            </>
          ) : (
            <>
              <Label>Marks for this section</Label>
              <Input value={fixed} onChangeText={setFixed} keyboardType="decimal-pad" placeholder="e.g. 5" />
            </>
          )}
          <Text style={{ fontFamily: F.sansBold, fontSize: 15, color: C.emerald, marginTop: 10 }}>It will print as: {preview}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 6 }}>
            Printed beside the heading. You can still add questions, but they need no marks. Useful for oral sections.
          </Text>
        </>
      ) : (
        <>
          <Label>Marks for each answer</Label>
          <Input value={each} onChangeText={setEach} keyboardType="decimal-pad" />
        </>
      )}

      <Label>Word bank (optional)</Label>
      <Input value={sec.wordBank} onChangeText={(v) => set({ wordBank: v })} placeholder="hold, embryo, food, trees" />
      <Button label="Save section" variant="saffron" disabled={!ok} style={{ marginTop: 20 }} onPress={save} />
      {!isNew && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
          <Link label="Move up" onPress={() => onMove(-1)} />
          <Link label="Move down" onPress={() => onMove(1)} />
          <Link label="Delete section" onPress={onDelete} />
        </View>
      )}
    </Sheet>
  );
}