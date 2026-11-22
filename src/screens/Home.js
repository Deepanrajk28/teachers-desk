import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, Animated, Easing, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button, Pill } from '../ui';
import { DAYS, MONTHS, MON, fromIso, daysFromToday, relLabel, nextReminderLabel, toIso } from '../dates';

function MonthStrip({ duties, heroIso }) {
  const base = fromIso(heroIso);
  const y = base.getFullYear();
  const m = base.getMonth();
  const n = new Date(y, m + 1, 0).getDate();
  const mine = new Set(duties.filter((d) => d.iso.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).map((d) => Number(d.iso.slice(8))));
  const todayIso = toIso(new Date());
  const todayDay = todayIso.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`) ? Number(todayIso.slice(8)) : 0;
  const done = [...mine].filter((d) => daysFromToday(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`) < 0).length;

  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, { toValue: 1, duration: 900, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, []);

  return (
    <View>
      <View style={s.strip}>
        {Array.from({ length: n }, (_, i) => {
          const day = i + 1;
          const isDuty = mine.has(day);
          const isHero = day === base.getDate();
          const target = isDuty ? 34 : 12;
          const h = p.interpolate({ inputRange: [Math.min(i / (n + 8), 0.95), Math.min((i + 8) / (n + 8), 1)], outputRange: [4, target], extrapolate: 'clamp' });
          return (
            <View key={day} style={s.tickCol}>
              <Animated.View
                style={{
                  width: '100%',
                  height: h,
                  borderRadius: 3,
                  backgroundColor: isHero ? C.emerald : isDuty ? 'rgba(43,190,133,0.5)' : 'rgba(255,255,255,0.16)',
                }}
              />
              <View style={[s.todayDot, day === todayDay && { backgroundColor: C.text }]} />
            </View>
          );
        })}
      </View>
      <View style={s.stripMeta}>
        <Text style={s.stripT}>{MONTHS[m]}</Text>
        <Text style={s.stripT}>{mine.size === 0 ? '' : `${done} of ${mine.size} done`}</Text>
      </View>
    </View>
  );
}

export default function Home({ duties, times, initial, notifOn, onUpload, onNotif }) {
  const insets = useSafeAreaInsets();
  const upcoming = duties.filter((d) => daysFromToday(d.iso) >= 0);
  const hero = upcoming[0];
  const rest = upcoming.slice(1);
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 150, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
      <View style={s.head}>
        <View>
          <Text style={s.h1}>Morning duty</Text>
          <Text style={s.h1sub}>{MONTHS[new Date().getMonth()]} {new Date().getFullYear()}</Text>
        </View>
        <View style={s.avatar}>
          <Text style={s.avatarT}>{initial}</Text>
        </View>
      </View>

      {!notifOn && (
        <Pressable onPress={onNotif} style={s.warn}>
          <Feather name="bell-off" size={20} color={C.emerald} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.warnT}>Notifications are off</Text>
            <Text style={s.warnS}>Turn them on so reminders can reach you.</Text>
          </View>
          <Feather name="chevron-right" size={20} color={C.muted} />
        </Pressable>
      )}

      {hero ? (
        <Animated.View style={[s.hero, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
          <View style={s.heroTop}>
            <Pill label={relLabel(daysFromToday(hero.iso))} />
            <Text style={s.heroFloor}>{hero.floor}</Text>
          </View>
          <View style={s.heroMid}>
            <Text style={s.heroNum}>{fromIso(hero.iso).getDate()}</Text>
            <View style={{ marginLeft: 16, paddingBottom: 14 }}>
              <Text style={s.heroDay}>{DAYS[fromIso(hero.iso).getDay()]}</Text>
              <Text style={s.heroMonth}>{MONTHS[fromIso(hero.iso).getMonth()]} {fromIso(hero.iso).getFullYear()}</Text>
            </View>
          </View>
          <View style={s.reminderRow}>
            <Feather name="bell" size={16} color={C.emerald} />
            <Text style={s.reminderT}>
              {nextReminderLabel(hero.iso, times) ? `Next reminder ${nextReminderLabel(hero.iso, times)}` : 'Reminders for this duty have been sent'}
            </Text>
          </View>
          <MonthStrip duties={duties} heroIso={hero.iso} />
        </Animated.View>
      ) : (
        <View style={s.empty}>
          <View style={s.sheetBack} />
          <View style={s.sheetFront}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={s.sheetRow}>
                <View style={[s.sheetBar, { width: 34 }]} />
                <View style={[s.sheetBar, { width: 46, backgroundColor: i === 2 ? C.emerald : C.line }]} />
              </View>
            ))}
          </View>
          <Text style={s.emptyH}>No duties yet</Text>
          <Text style={s.emptyP}>Upload this month’s chart and we’ll find every day marked {initial}.</Text>
          <Button label="Upload chart" icon="upload" onPress={onUpload} style={{ marginTop: 20, alignSelf: 'stretch' }} />
        </View>
      )}

      {rest.length > 0 && (
        <>
          <Text style={s.section}>Coming up</Text>
          <View style={s.list}>
            {rest.map((d, i) => {
              const dt = fromIso(d.iso);
              const n = daysFromToday(d.iso);
              return (
                <View key={d.iso} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: C.line }]}>
                  <View style={s.rowDate}>
                    <Text style={s.rowNum}>{dt.getDate()}</Text>
                    <Text style={s.rowMon}>{MON[dt.getMonth()]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowDay}>{DAYS[dt.getDay()]}</Text>
                    <Text style={s.rowFloor}>{d.floor}</Text>
                  </View>
                  <Pill label={relLabel(n)} tone={n === 1 ? 'saffron' : 'soft'} />
                </View>
              );
            })}
          </View>
        </>
      )}

      {hero && (
        <Pressable onPress={onUpload} style={s.dashed}>
          <Feather name="upload" size={18} color={C.muted} />
          <Text style={s.dashedT}>Upload next month’s chart</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  h1: { fontFamily: F.serif, fontSize: 34, color: C.text },
  h1sub: { fontFamily: F.sans, fontSize: 15, color: C.muted, marginTop: 2 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
  avatarT: { fontFamily: F.serif, fontSize: 18, color: C.onAccent, letterSpacing: 1 },
  warn: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 18, padding: 16, marginBottom: 16 },
  warnT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  warnS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  hero: { backgroundColor: C.hero, borderRadius: 30, padding: 24 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroFloor: { fontFamily: F.sansMed, fontSize: 15, color: 'rgba(247,248,251,0.72)' },
  heroMid: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 },
  heroNum: { fontFamily: F.serif, fontSize: 110, lineHeight: 124, color: C.text },
  heroDay: { fontFamily: F.serif, fontSize: 26, color: C.text },
  heroMonth: { fontFamily: F.sans, fontSize: 15, color: 'rgba(247,248,251,0.6)', marginTop: 2 },
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.12)', marginBottom: 20 },
  reminderT: { fontFamily: F.sansMed, fontSize: 14, color: C.text },
  strip: { flexDirection: 'row', alignItems: 'flex-end', height: 42, gap: 3 },
  tickCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  todayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 5, backgroundColor: 'transparent' },
  stripMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  stripT: { fontFamily: F.sans, fontSize: 13, color: 'rgba(247,248,251,0.6)' },
  section: { fontFamily: F.serif, fontSize: 22, color: C.text, marginTop: 30, marginBottom: 12 },
  list: { backgroundColor: C.surface, borderRadius: 24, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  rowDate: { width: 56, alignItems: 'center', marginRight: 14 },
  rowNum: { fontFamily: F.serif, fontSize: 30, color: C.text, lineHeight: 34 },
  rowMon: { fontFamily: F.sansMed, fontSize: 13, color: C.muted },
  rowDay: { fontFamily: F.sansBold, fontSize: 16, color: C.text },
  rowFloor: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 2 },
  dashed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 58, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(242,246,243,0.22)', marginTop: 22 },
  dashedT: { fontFamily: F.sansMed, fontSize: 15, color: C.muted },
  empty: { backgroundColor: C.surface, borderRadius: 30, padding: 26, alignItems: 'center', marginTop: 10 },
  sheetBack: { position: 'absolute', top: 30, width: 112, height: 130, borderRadius: 16, backgroundColor: C.emeraldSoft, transform: [{ rotate: '-7deg' }] },
  sheetFront: { width: 112, height: 130, borderRadius: 16, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, padding: 16, justifyContent: 'space-between', marginBottom: 22, marginTop: 4 },
  sheetRow: { flexDirection: 'row', gap: 8 },
  sheetBar: { height: 8, borderRadius: 4, backgroundColor: C.line },
  emptyH: { fontFamily: F.serif, fontSize: 24, color: C.text },
  emptyP: { fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.muted, textAlign: 'center', marginTop: 8, maxWidth: 290 },
});
