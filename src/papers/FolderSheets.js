import React, { useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Label, Input, Chips } from './FormBits';
import { academicYears } from './PaperStore';

// Small bottom sheet that is only as tall as its content (the big Sheet in FormBits is 90% tall).
export function BottomSheet({ title, subtitle, onClose, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 18 }]}>
          <Text style={s.title} numberOfLines={2}>{title}</Text>
          {!!subtitle && <Text style={s.sub}>{subtitle}</Text>}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// A list of choices. items: [{ label, hint, danger, onPress }]
export function MenuSheet({ title, subtitle, items, onClose }) {
  return (
    <BottomSheet title={title} subtitle={subtitle} onClose={onClose}>
      <View style={{ marginTop: 8 }}>
        {items.map((it, i) => (
          <Pressable key={it.label} onPress={it.onPress} style={[s.row, i === items.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.rowT, it.danger && { color: '#F0A08A' }]}>{it.label}</Text>
              {!!it.hint && <Text style={s.rowS}>{it.hint}</Text>}
            </View>
            <Text style={s.chev}>›</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const SUGGESTIONS = ['Half Yearly', 'Quarterly', 'Annual', 'Unit Test'];

// New folder / rename folder.
export function FolderFormSheet({ initial, onSave, onClose }) {
  const years = academicYears();
  const [name, setName] = useState(initial?.name || '');
  const [year, setYear] = useState(initial ? initial.year || '' : years[1]);
  const ok = name.trim().length > 0;
  return (
    <BottomSheet title={initial ? 'Rename folder' : 'New folder'} onClose={onClose}>
      <Label>Folder name</Label>
      <Input value={name} onChangeText={setName} placeholder="For example Half Yearly" maxLength={40} />
      {!initial && (
        <>
          <Label>Quick names</Label>
          <Chips options={SUGGESTIONS} value={name.trim()} onChange={setName} />
        </>
      )}
      <Label>Academic year</Label>
      <Chips options={[{ id: '', label: 'No year' }, ...years.map((y) => ({ id: y, label: y }))]} value={year} onChange={setYear} />
      <Button label="Save" disabled={!ok} onPress={() => onSave(name.trim(), year)} style={{ marginTop: 24 }} />
    </BottomSheet>
  );
}

// Choose where papers go. `current` is the folder they are in now (or null).
export function MoveSheet({ title, folders, counts, current, onPick, onNew, onClose }) {
  const items = [
    ...folders.filter((f) => f.id !== current).map((f) => ({
      label: `${f.name}${f.year ? ` · ${f.year}` : ''}`,
      hint: `${counts[f.id] || 0} paper${counts[f.id] === 1 ? '' : 's'}`,
      onPress: () => onPick(f.id),
    })),
    ...(current ? [{ label: 'Not in a folder', hint: 'Back to the main list', onPress: () => onPick(null) }] : []),
    { label: 'New folder…', onPress: onNew },
  ];
  return <MenuSheet title={title} subtitle={folders.length ? 'Choose a folder' : 'You have no folders yet'} items={items} onClose={onClose} />;
}

const s = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: '#10281B', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 20 },
  title: { fontFamily: F.sansBold, fontSize: 20, color: C.text },
  sub: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  rowT: { fontFamily: F.sansMed, fontSize: 16, color: C.text },
  rowS: { fontFamily: F.sans, fontSize: 12.5, color: C.muted, marginTop: 2 },
  chev: { fontSize: 22, color: C.muted, marginLeft: 10 },
});