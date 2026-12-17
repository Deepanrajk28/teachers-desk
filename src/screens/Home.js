import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Animated, Easing, Pressable, ImageBackground, Image } from 'react-native';
import Feather from '../icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Pill, Segmented, IconTile, GlassBg } from '../ui';
import { DAYS, MONTHS, MON, fromIso, daysFromToday, relLabel, nextReminderLabel, toIso } from '../dates';

const HERO = require('../../assets/bg_sun.jpg');
const LOGO = require('../../assets/logo_tile.png');

function MonthTile({ duties, heroIso }) {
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
    <View style={s.tile}>
      <GlassBg />
      <View style={s.tileHead}>
        <IconTile name="calendar" size={44} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={s.tileT}>{MONTHS[m]}</Text>
          <Text style={s.tileS}>{mine.size === 0 ? 'No duties' : `${done} of ${mine.size} done`}</Text>
        </View>
        <Text style={s.tileBig}>{mine.size}</Text>
      </View>
      <View style={s.strip}>
        {Array.from({ length: n }, (_, i) => {
          const day = i + 1;
          const isDuty = mine.has(day);
          const isHero = day === base.getDate();
          const target = isDuty ? 34 : 12;
          const h = p.interpolate({ inputRange: [Math.min(i / (n + 8), 0.95), Math.min((i + 8) / (n + 8), 1)], outputRange: [4, target], extrapolate: 'clamp' });
          return (
            <View key={day} style={s.tickCol}>
              <Animated.View style={{ width: '100%', height: h, borderRadius: 3, backgroundColor: isHero ? C.emerald : isDuty ? 'rgba(183,207,156,0.5)' : 'rgba(255,255,255,0.16)' }} />
              <View style={[s.todayDot, day === todayDay && { backgroundColor: C.text }]} />
            </View>
          );
        })}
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
  const reminder = hero ? nextReminderLabel(hero.iso, times) : null;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 150, paddingHorizontal: 18 }} showsVerticalScrollIndicator={false}>
      <View style={s.head}>
        <View>
          <Text style={s.h1}>Morning duty</Text>
          <Text style={s.h1sub}>{DAYS[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]}</Text>
        </View>
        <View style={s.avatar}>
          <GlassBg />
          <Text style={s.avatarT}>{initial}</Text>
        </View>
      </View>

      {!notifOn && (
        <Pressable onPress={onNotif} style={s.warn}>
          <GlassBg />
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
          <ImageBackground source={HERO} style={s.hero} imageStyle={{ borderRadius: 34 }} resizeMode="cover">
            <View style={s.heroTop}>
              <Pill label={relLabel(daysFromToday(hero.iso))} />
              <View style={s.glassPill}>
                <GlassBg intensity={30} />
                <Text style={s.glassPillT}>{DAYS[fromIso(hero.iso).getDay()]}</Text>
              </View>
            </View>
            <View style={s.heroMid}>
              <Text style={s.heroNum}>{fromIso(hero.iso).getDate()}</Text>
              <Text style={s.heroMonth}>{MONTHS[fromIso(hero.iso).getMonth()]}{'\n'}{fromIso(hero.iso).getFullYear()}</Text>
            </View>
            <View style={s.heroBar}>
              <GlassBg intensity={55} />
              <View style={{ flex: 1 }}>
                <Text style={s.heroBarT}>{hero.floor}</Text>
                <Text style={s.heroBarS}>{reminder ? `Next reminder ${reminder}` : 'Reminders for this duty were sent'}</Text>
              </View>
              <View style={s.round}>
                <Feather name="bell" size={18} color={C.onAccent} />
              </View>
            </View>
          </ImageBackground>
          <MonthTile duties={duties} heroIso={hero.iso} />
        </Animated.View>
      ) : (
        <View style={s.empty}>
          <GlassBg />
          <View style={{ padding: 22, paddingTop: 30, alignItems: 'center' }}>
            <Image source={LOGO} style={s.logo} />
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
          <View style={{ marginTop: 16 }}>
            <Segmented options={[{ id: 'upcoming', label: `Upcoming  ${rest.length}` }, { id: 'done', label: `Done  ${past.length}` }]} value={tab} onChange={setTab} />
          </View>
          <View style={s.list}>
            <GlassBg />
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
            <GlassBg />
            <Feather name="edit-2" size={18} color={C.emerald} />
            <Text style={s.actionT}>Edit duties</Text>
          </Pressable>
          <Pressable onPress={onUpload} style={s.action}>
            <GlassBg />
            <Feather name="upload" size={18} color={C.emerald} />
            <Text style={s.actionT}>New chart</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const glass = { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, overflow: 'hidden' };

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  h1: { fontFamily: F.serif, fontSize: 36, color: C.text },
  h1sub: { fontFamily: F.sans, fontSize: 15, color: C.muted, marginTop: 2 },
  avatar: { ...glass, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  avatarT: { fontFamily: F.sansBold, fontSize: 16, color: C.emerald, letterSpacing: 1 },
  warn: { ...glass, flexDirection: 'row', alignItems: 'center', borderRadius: 26, padding: 14, marginBottom: 14 },
  warnT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  warnS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  hero: { height: 400, borderRadius: 34, padding: 16, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingTop: 4 },
  glassPill: { ...glass, height: 32, paddingHorizontal: 16, borderRadius: 16, justifyContent: 'center' },
  glassPillT: { fontFamily: F.sansMed, fontSize: 13, color: C.text },
  heroMid: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 6 },
  heroNum: { fontFamily: F.serif, fontSize: 108, lineHeight: 118, color: C.text },
  heroMonth: { fontFamily: F.sansMed, fontSize: 17, lineHeight: 22, color: C.muted, marginLeft: 14, marginBottom: 20 },
  heroBar: { ...glass, flexDirection: 'row', alignItems: 'center', borderRadius: 26, paddingVertical: 14, paddingLeft: 20, paddingRight: 14 },
  heroBarT: { fontFamily: F.sansBold, fontSize: 20, color: C.text },
  heroBarS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 3 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
  tile: { ...glass, borderRadius: 30, padding: 18, marginTop: 14 },
  tileHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  tileT: { fontFamily: F.sansBold, fontSize: 18, color: C.text },
  tileS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  tileBig: { fontFamily: F.serif, fontSize: 40, color: C.text },
  strip: { flexDirection: 'row', alignItems: 'flex-end', height: 46, gap: 3 },
  tickCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  todayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 5, backgroundColor: 'transparent' },
  list: { ...glass, borderRadius: 30, paddingHorizontal: 18, marginTop: 14 },
  none: { fontFamily: F.sans, fontSize: 15, color: C.muted, paddingVertical: 24, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },
  rowDate: { width: 56, alignItems: 'center', marginRight: 14 },
  rowNum: { fontFamily: F.serif, fontSize: 30, color: C.text, lineHeight: 34 },
  rowMon: { fontFamily: F.sansMed, fontSize: 13, color: C.muted },
  rowDay: { fontFamily: F.sansBold, fontSize: 16, color: C.text },
  rowFloor: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  action: { ...glass, flex: 1, height: 58, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  actionT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  empty: { ...glass, borderRadius: 34, marginTop: 4 },
  logo: { width: 112, height: 112, borderRadius: 28, marginBottom: 18 },
  emptyH: { fontFamily: F.serif, fontSize: 26, color: C.text },
  emptyP: { fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.muted, textAlign: 'center', marginTop: 8, maxWidth: 290 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 27, backgroundColor: C.emerald, paddingHorizontal: 28, marginTop: 20 },
  ctaT: { fontFamily: F.sansBold, fontSize: 16, color: C.onAccent },
});