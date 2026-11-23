import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Animated, Easing, Pressable, ImageBackground, Image } from 'react-native';
import Feather from '../icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Pill, Segmented, IconTile } from '../ui';
import { DAYS, MONTHS, MON, fromIso, daysFromToday, relLabel, nextReminderLabel, toIso } from '../dates';

const HERO = require('../../assets/hero.jpg');

function MonthStrip({ duties, heroIso }) {
  const base = fromIso(heroIso);
  const y = base.getFullYear();
  const m = base.getMonth();
  const n = new Date(y, m + 1, 0).getDate();
  const key = `${y}-${String(m + 1).padStart(2, '0')}`;
  const mine = new Set(duties.filter((d) => d.iso.startsWith(key)).map((d) => Number(d.iso.slice(8))));
  const todayIso = toIso(new Date());
  const todayDay = todayIso.startsWith(key) ? Number(todayIso.slice(8)) : 0;
  const done = [...mine].filter((d) => daysFromToday(`${key}-${String(d).padStart(2, '0')}`) < 0).length;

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
              <Animated.View style={{ width: '100%', height: h, borderRadius: 3, backgroundColor: isHero ? C.emerald : isDuty ? 'rgba(43,190,133,0.55)' : 'rgba(255,255,255,0.18)' }} />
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

function DutyRow({ d, first, tone }) {
  const dt = fromIso(d.iso);
  const n = daysFromToday(d.iso);
  return (
    <View style={[s.row, !first && { borderTopWidth: 1, borderTopColor: C.line }]}>
      <View style={s.rowDate}>
        <Text style={s.rowNum}>{dt.getDate()}</Text>
        <Text style={s.rowMon}>{MON[dt.getMonth()]}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowDay}>{DAYS[dt.getDay()]}</Text>
        <Text style={s.rowFloor}>{d.floor}</Text>
      </View>
      {tone === 'done' ? <Pill label="Done" tone="soft" /> : <Pill label={relLabel(n)} tone={n === 1 ? 'saffron' : 'soft'} />}
    </View>
  );
}

export default function Home({ duties, times, initial, notifOn, onUpload, onEdit, onNotif }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('upcoming');
  const upcoming = duties.filter((d) => daysFromToday(d.iso) >= 0);
  const past = duties.filter((d) => daysFromToday(d.iso) < 0).reverse();
  const hero = upcoming[0];
  const rest = upcoming.slice(1);
  const shown = tab === 'upcoming' ? rest : past;
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  const now = new Date();

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 150, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
      <View style={s.head}>
        <View>
          <Text style={s.h1}>Morning duty</Text>
          <Text style={s.h1sub}>{MONTHS[now.getMonth()]} {now.getFullYear()}</Text>
        </View>
        <View style={s.avatarRing}>
          <View style={s.avatar}>
            <Text style={s.avatarT}>{initial}</Text>
          </View>
        </View>
      </View>

      {!notifOn && (
        <Pressable onPress={onNotif} style={s.warn}>
          <IconTile name="bell-off" size={42} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.warnT}>Notifications are off</Text>
            <Text style={s.warnS}>Tap to turn them on so reminders reach you.</Text>
          </View>
          <Feather name="chevron-right" size={20} color={C.muted} />
        </Pressable>
      )}

      {hero ? (
        <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <ImageBackground source={HERO} style={s.hero} imageStyle={{ borderRadius: 32 }} resizeMode="cover">
            <View style={s.heroShade} />
            <View style={s.heroTop}>
              <Pill label={relLabel(daysFromToday(hero.iso))} />
              <View style={s.glassPill}>
                <Text style={s.glassPillT}>{hero.floor}</Text>
              </View>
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
          </ImageBackground>
        </Animated.View>
      ) : (
        <View style={s.empty}>
          <Image source={HERO} style={s.emptyImg} resizeMode="cover" />
          <View style={{ padding: 22, alignItems: 'center' }}>
            <Text style={s.emptyH}>{duties.length ? 'No upcoming duties' : 'No duties yet'}</Text>
            <Text style={s.emptyP}>
              {duties.length ? 'Upload next month’s chart when you receive it.' : `Upload this month’s chart and we’ll find every day marked ${initial}.`}
            </Text>
            <Pressable onPress={onUpload} style={s.cta}>
              <Feather name="upload" size={18} color={C.onAccent} />
              <Text style={s.ctaT}>Upload chart</Text>
            </Pressable>
          </View>
        </View>
      )}

      {hero && (
        <>
          <View style={{ marginTop: 22 }}>
            <Segmented options={[{ id: 'upcoming', label: `Upcoming  ${rest.length}` }, { id: 'done', label: `Done  ${past.length}` }]} value={tab} onChange={setTab} />
          </View>
          <View style={s.list}>
            {shown.length === 0 ? (
              <Text style={s.none}>{tab === 'upcoming' ? 'No more duties after this one.' : 'Nothing completed yet.'}</Text>
            ) : (
              shown.map((d, i) => <DutyRow key={d.iso} d={d} first={i === 0} tone={tab === 'done' ? 'done' : 'up'} />)
            )}
          </View>
        </>
      )}

      {(hero || duties.length > 0) && (
        <View style={s.actions}>
          <Pressable onPress={onEdit} style={s.action}>
            <Feather name="edit-2" size={18} color={C.emerald} />
            <Text style={s.actionT}>Edit duties</Text>
          </Pressable>
          <Pressable onPress={onUpload} style={s.action}>
            <Feather name="upload" size={18} color={C.emerald} />
            <Text style={s.actionT}>New chart</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const glass = { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line };

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  h1: { fontFamily: F.sansBold, fontSize: 32, color: C.text },
  h1sub: { fontFamily: F.sans, fontSize: 15, color: C.muted, marginTop: 2 },
  avatarRing: { width: 60, height: 60, borderRadius: 30, borderWidth: 1.5, borderColor: 'rgba(43,190,133,0.55)', alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
  avatarT: { fontFamily: F.sansBold, fontSize: 16, color: C.onAccent, letterSpacing: 1 },
  warn: { ...glass, flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 14, marginBottom: 16 },
  warnT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  warnS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  hero: { borderRadius: 32, padding: 22, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(4,19,15,0.22)', borderRadius: 32 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  glassPill: { height: 30, paddingHorizontal: 14, borderRadius: 15, backgroundColor: 'rgba(4,19,15,0.55)', borderWidth: 1, borderColor: C.line, justifyContent: 'center' },
  glassPillT: { fontFamily: F.sansMed, fontSize: 13, color: C.text },
  heroMid: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  heroNum: { fontFamily: F.serif, fontSize: 112, lineHeight: 126, color: C.text },
  heroDay: { fontFamily: F.sansBold, fontSize: 24, color: C.text },
  heroMonth: { fontFamily: F.sans, fontSize: 15, color: C.muted, marginTop: 2 },
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: 'rgba(4,19,15,0.6)', borderWidth: 1, borderColor: C.line, marginBottom: 20 },
  reminderT: { fontFamily: F.sansMed, fontSize: 14, color: C.text },
  strip: { flexDirection: 'row', alignItems: 'flex-end', height: 42, gap: 3 },
  tickCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  todayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 5, backgroundColor: 'transparent' },
  stripMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  stripT: { fontFamily: F.sans, fontSize: 13, color: C.muted },
  list: { ...glass, borderRadius: 28, paddingHorizontal: 18, marginTop: 14 },
  none: { fontFamily: F.sans, fontSize: 15, color: C.muted, paddingVertical: 24, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  rowDate: { width: 56, alignItems: 'center', marginRight: 14 },
  rowNum: { fontFamily: F.serif, fontSize: 30, color: C.text, lineHeight: 34 },
  rowMon: { fontFamily: F.sansMed, fontSize: 13, color: C.muted },
  rowDay: { fontFamily: F.sansBold, fontSize: 16, color: C.text },
  rowFloor: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  action: { ...glass, flex: 1, height: 56, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  actionT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  empty: { ...glass, borderRadius: 32, overflow: 'hidden', marginTop: 6 },
  emptyImg: { width: '100%', height: 190 },
  emptyH: { fontFamily: F.sansBold, fontSize: 24, color: C.text },
  emptyP: { fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.muted, textAlign: 'center', marginTop: 8, maxWidth: 290 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 27, backgroundColor: C.emerald, paddingHorizontal: 28, marginTop: 20 },
  ctaT: { fontFamily: F.sansBold, fontSize: 16, color: C.onAccent },
});
