import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, Linking, Alert, Switch } from 'react-native';
import Feather from '../icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { fmtTime } from '../dates';
import { IconTile, GlassBg } from '../ui';
import { DEFAULT_TIMES, DEFAULT_MORNING } from '../storage';
import GeminiSetup from '../papers/GeminiSetup';

function Card({ icon, title, sub, children }) {
  return (
    <View style={s.card}>
      <GlassBg />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <IconTile name={icon} />
        <Text style={[s.cardT, { flex: 1 }]}>{title}</Text>
      </View>
      {!!sub && <Text style={s.cardS}>{sub}</Text>}
      {children}
    </View>
  );
}

export default function Settings({ initial, times, morning, onInitial, onTimes, onMorning, onTest, onClear, onSchool }) {
  const insets = useSafeAreaInsets();
  const [val, setVal] = useState(initial);
  const [editing, setEditing] = useState(null); // index, 'new' or null
  const [ai, setAi] = useState(false);

  const onPick = (e, date) => {
    const idx = editing;
    setEditing(null);
    if (e.type !== 'set' || !date) return;
    const t = { h: date.getHours(), m: date.getMinutes() };
    if (idx === 'morning') return onMorning({ on: true, time: t });
    let next = idx === 'new' ? [...times, t] : times.map((x, i) => (i === idx ? t : x));
    next = next.filter((x, i, a) => a.findIndex((y) => y.h === x.h && y.m === x.m) === i).sort((a, b) => a.h * 60 + a.m - (b.h * 60 + b.m));
    onTimes(next);
  };

  const pickerValue = () => {
    const d = new Date();
    const t = editing === 'morning' ? morning.time : editing !== null && editing !== 'new' ? times[editing] : { h: 20, m: 0 };
    d.setHours(t.h, t.m, 0, 0);
    return d;
  };

  const isDefault = times.length === 2 && times.every((t, i) => t.h === DEFAULT_TIMES[i].h && t.m === DEFAULT_TIMES[i].m);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: 150 }} showsVerticalScrollIndicator={false}>
      <Text style={s.h1}>Settings</Text>

      <Card icon="user" title="Your initial" sub="We match this against the Ground floor and First floor columns.">
        <TextInput
          value={val}
          onChangeText={(t) => setVal(t.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3))}
          onEndEditing={() => val.length >= 2 && onInitial(val)}
          onBlur={() => (val.length >= 2 ? onInitial(val) : setVal(initial))}
          autoCapitalize="characters"
          maxLength={3}
          style={s.input}
        />
      </Card>

      <Card icon="clock" title="Reminder times" sub="You get these the evening before each duty. Choose up to three.">
        {times.map((t, i) => (
          <View key={`${t.h}:${t.m}`} style={s.timeRow}>
            <Pressable onPress={() => setEditing(i)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
              <Feather name="clock" size={18} color={C.muted} />
              <Text style={s.time}>{fmtTime(t)}</Text>
            </Pressable>
            {times.length > 1 && (
              <Pressable onPress={() => onTimes(times.filter((_, j) => j !== i))} hitSlop={12}>
                <Feather name="x" size={20} color={C.muted} />
              </Pressable>
            )}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          {times.length < 3 && (
            <Pressable onPress={() => setEditing('new')} style={s.small}>
              <Feather name="plus" size={16} color={C.emerald} />
              <Text style={s.smallT}>Add time</Text>
            </Pressable>
          )}
          {!isDefault && (
            <Pressable onPress={() => onTimes(DEFAULT_TIMES)} style={s.small}>
              <Text style={s.smallT}>Reset to 6:30 PM, 9:30 PM</Text>
            </Pressable>
          )}
        </View>
        {editing !== null && <DateTimePicker value={pickerValue()} mode="time" is24Hour={false} onChange={onPick} />}
      </Card>

      <Card icon="sunrise" title="Morning of duty" sub="One extra alert on the duty day itself. Off unless you turn it on.">
        <View style={s.switchRow}>
          <Text style={s.switchT}>{morning.on ? 'On' : 'Off'}</Text>
          <Switch
            value={morning.on}
            onValueChange={(on) => onMorning({ on, time: on ? morning.time : DEFAULT_MORNING.time })}
            trackColor={{ false: 'rgba(233,240,228,0.18)', true: C.emeraldSoft }}
            thumbColor={morning.on ? C.emerald : '#A9BDAE'}
          />
        </View>
        {morning.on && (
          <Pressable onPress={() => setEditing('morning')} style={[s.timeRow, { borderBottomWidth: 0 }]}>
            <Feather name="sunrise" size={18} color={C.muted} />
            <Text style={s.time}>{fmtTime(morning.time)}</Text>
            <Text style={[s.cardS, { marginLeft: 'auto', marginTop: 0 }]}>Tap to change</Text>
          </Pressable>
        )}
      </Card>

      {!!onSchool && (
        <Card icon="file-text" title="School header" sub="Name, logo and address shown at the top of every question paper.">
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            <Pressable onPress={onSchool} style={s.small}>
              <Feather name="edit-2" size={16} color={C.emerald} />
              <Text style={s.smallT}>Edit school header</Text>
            </Pressable>
          </View>
        </Card>
      )}

      <Card icon="image" title="AI handwriting reader" sub="Gemini reads handwritten pages much better than the phone reader. Your key is saved on this phone only.">
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          <Pressable onPress={() => setAi(true)} style={s.small}>
            <Feather name="lock" size={16} color={C.emerald} />
            <Text style={s.smallT}>Gemini key</Text>
          </Pressable>
        </View>
        {ai && <GeminiSetup onClose={() => setAi(false)} />}
      </Card>

      <Card icon="battery" title="Make sure reminders arrive" sub="Open app settings, go to Battery, and choose “Allow background power usage” (or “No restrictions”). Without it, some phones stop reminders when the app is closed.">
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          <Pressable onPress={() => Linking.openSettings()} style={s.small}>
            <Feather name="settings" size={16} color={C.emerald} />
            <Text style={s.smallT}>Open app settings</Text>
          </Pressable>
          <Pressable onPress={onTest} style={s.small}>
            <Feather name="bell" size={16} color={C.emerald} />
            <Text style={s.smallT}>Send test</Text>
          </Pressable>
        </View>
      </Card>

      <Pressable
        onPress={() => Alert.alert('Clear all duties?', 'Your initial and reminder times stay. Saved duties and reminders are removed.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear duties', style: 'destructive', onPress: onClear }])}
        style={s.clear}
      >
        <Text style={s.clearT}>Clear saved duties</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontFamily: F.serif, fontSize: 38, color: C.text, marginBottom: 20 },
  card: { overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 30, padding: 20, marginBottom: 16 },
  cardT: { fontFamily: F.sansBold, fontSize: 19, color: C.text },
  cardS: { fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 12 },
  input: { fontFamily: F.sansBold, fontSize: 44, color: C.text, letterSpacing: 5, marginTop: 8, paddingVertical: 4, borderBottomWidth: 2, borderBottomColor: C.emerald },
  timeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  time: { fontFamily: F.sansBold, fontSize: 19, color: C.text, marginLeft: 12 },
  small: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 16, borderRadius: 21, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)' },
  smallT: { fontFamily: F.sansBold, fontSize: 14, color: C.emerald },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  switchT: { fontFamily: F.sansBold, fontSize: 17, color: C.text },
  clear: { alignItems: 'center', padding: 18 },
  clearT: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
});