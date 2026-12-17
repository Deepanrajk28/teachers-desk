import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import Feather from '../icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button, GlassBg } from '../ui';
import { DAYS, MON, fromIso, toIso } from '../dates';

export default function Review({ rows: initialRows, initial: initialInitial, editing, onCancel, onSave }) {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState(initialRows);
  const [me, setMe] = useState(initialInitial);
  const [touched, setTouched] = useState({});
  const [picking, setPicking] = useState(false);

  const auto = (r) => !!me && (r.ground === me || r.first === me);
  const mine = (r) => (touched[r.iso] !== undefined ? touched[r.iso] : r.override !== undefined ? r.override : auto(r));
  const count = rows.filter(mine).length;

  const detected = useMemo(() => {
    const m = {};
    rows.forEach((r) => [r.ground, r.first].filter(Boolean).forEach((t) => (m[t] = (m[t] || 0) + 1)));
    return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const toggle = (r) => setTouched((t) => ({ ...t, [r.iso]: !mine(r) }));

  const addDate = (_, date) => {
    setPicking(false);
    if (!date) return;
    const iso = toIso(date);
    setRows((rs) => (rs.some((r) => r.iso === iso) ? rs : [...rs, { iso, ground: '', first: '', manual: true }].sort((a, b) => (a.iso < b.iso ? -1 : 1))));
    setTouched((t) => ({ ...t, [iso]: true }));
  };

  const save = () => {
    const out = rows.map((r) => {
      const next = { ...r };
      delete next.uncertain;
      if (r.manual) next.override = mine(r);
      else if (touched[r.iso] !== undefined) {
        if (touched[r.iso] !== auto(r)) next.override = touched[r.iso];
        else delete next.override;
      }
      return next;
    });
    onSave({ rows: out, initial: me });
  };

  const Cell = ({ t }) => <Text style={[s.cell, t === me && s.cellMe]}>{t || '–'}</Text>;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 170 }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={onCancel} hitSlop={14} style={s.close}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={s.h1}>{editing ? 'Edit your duties' : 'Check your duties'}</Text>
        <Text style={s.p}>
          {editing ? `${rows.length} dates saved.` : `Found ${rows.length} dates.`} {count === 0 ? `No days marked ${me || 'for you'} yet.` : `${count} marked ${me}.`} Tap a row to add or remove it.
        </Text>

        <Text style={s.lbl}>Initials in this chart</Text>
        <View style={s.chips}>
          {detected.map(([t, n]) => (
            <Pressable key={t} onPress={() => setMe(t)} style={[s.chip, t === me && s.chipOn]}>
              <Text style={[s.chipT, t === me && s.chipTOn]}>{t}</Text>
              <Text style={[s.chipN, t === me && { color: C.onAccent }]}>{n}</Text>
            </Pressable>
          ))}
        </View>
        {!!me && !detected.some(([t]) => t === me) && <Text style={s.miss}>{me} was not found. Tap your initial above, or mark rows yourself.</Text>}

        <View style={s.colHead}>
          <Text style={[s.colT, { width: 70 }]}>Date</Text>
          <Text style={[s.colT, { flex: 1 }]}>Day</Text>
          <Text style={[s.colT, { width: 50, textAlign: 'center' }]}>Ground</Text>
          <Text style={[s.colT, { width: 50, textAlign: 'center' }]}>First</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={s.list}>
          <GlassBg />
          {rows.map((r, i) => {
            const on = mine(r);
            const dt = fromIso(r.iso);
            return (
              <Pressable key={r.iso} onPress={() => toggle(r)} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: C.line }, on && { backgroundColor: C.emeraldSoft }]}>
                <View style={{ width: 70 }}>
                  <Text style={s.date}>{dt.getDate()} {MON[dt.getMonth()]}</Text>
                  {r.uncertain && !r.manual && <Text style={s.check}>Check</Text>}
                </View>
                <Text style={s.day}>{DAYS[dt.getDay()].slice(0, 3)}</Text>
                <View style={{ width: 50, alignItems: 'center' }}><Cell t={r.ground} /></View>
                <View style={{ width: 50, alignItems: 'center' }}><Cell t={r.first} /></View>
                <View style={[s.tick, on && s.tickOn]}>{on && <Feather name="check" size={16} color={C.onAccent} />}</View>
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={() => setPicking(true)} style={s.add}>
          <Feather name="plus" size={18} color={C.muted} />
          <Text style={s.addT}>Add a date</Text>
        </Pressable>
        {picking && <DateTimePicker value={new Date()} mode="date" onChange={addDate} />}
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        <Button label={count ? `Save ${count} ${count === 1 ? 'duty' : 'duties'}` : 'Save chart'} variant="saffron" onPress={save} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  h1: { fontFamily: F.sansBold, fontSize: 32, color: C.text },
  p: { fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.muted, marginTop: 8 },
  lbl: { fontFamily: F.sansBold, fontSize: 15, color: C.text, marginTop: 24, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipT: { fontFamily: F.sansBold, fontSize: 15, color: C.text, letterSpacing: 0.5 },
  chipTOn: { color: C.onAccent },
  chipN: { fontFamily: F.sans, fontSize: 13, color: C.muted },
  miss: { fontFamily: F.sans, fontSize: 14, color: C.emerald, marginTop: 10 },
  colHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginTop: 26, marginBottom: 8 },
  colT: { fontFamily: F.sansMed, fontSize: 13, color: C.muted },
  list: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 28, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  date: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  check: { fontFamily: F.sansMed, fontSize: 12, color: C.emerald, marginTop: 1 },
  day: { flex: 1, fontFamily: F.sans, fontSize: 15, color: C.muted },
  cell: { fontFamily: F.sansMed, fontSize: 15, color: C.muted, letterSpacing: 0.5 },
  cellMe: { fontFamily: F.sansBold, color: C.onAccent, backgroundColor: C.emerald, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
  tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(242,246,243,0.25)', marginLeft: 12, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: C.emerald, borderColor: C.emerald },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, marginTop: 18 },
  addT: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(4,19,15,0.92)', paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line },
});