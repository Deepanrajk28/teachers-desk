import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, Animated, Easing, ScrollView } from 'react-native';
import Feather from '../icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { readChart } from '../ocr';
import { GlassBg } from '../ui';

function Option({ icon, title, sub, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.option, pressed && { opacity: 0.85 }]}>
      <GlassBg />
      <View style={s.optIcon}>
        <Feather name={icon} size={22} color={C.emerald} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.optT}>{title}</Text>
        <Text style={s.optS}>{sub}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={C.muted} />
    </Pressable>
  );
}

export default function Upload({ onBack, onRead, onManual }) {
  const insets = useSafeAreaInsets();
  const [uri, setUri] = useState(null);
  const [error, setError] = useState('');
  const scan = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!uri) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scan, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scan, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [uri]);

  const run = async (camera) => {
    setError('');
    try {
      let res;
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return setError('Camera access is off. Allow it in phone settings, or choose from your gallery.');
        res = await ImagePicker.launchCameraAsync({ quality: 1 });
      } else {
        res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      }
      if (res.canceled || !res.assets?.length) return;
      const u = res.assets[0].uri;
      setUri(u);
      const rows = await readChart(u);
      if (!rows.length) {
        setUri(null);
        return setError('No dates found. Try a sharper, straighter picture where the whole table is visible.');
      }
      onRead(rows);
    } catch (e) {
      setUri(null);
      setError(`Could not read that picture. ${(e && e.message) || ''}`.trim());
    }
  };

  // The bottom dock is visible on this page, so leave room for it.
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 22, paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
    >
      <Pressable onPress={onBack} hitSlop={14} style={s.close}>
        <Feather name="x" size={22} color={C.text} />
      </Pressable>

      {uri ? (
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <Text style={s.h1}>Reading your chart</Text>
          <Text style={s.p}>Finding every date and initial.</Text>
          <View style={s.preview}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,19,15,0.45)' }]} />
            <Animated.View style={[s.scanLine, { transform: [{ translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [0, 360] }) }] }]} />
          </View>
        </View>
      ) : (
        <View>
          <Text style={s.h1}>Add this month’s chart</Text>
          <Text style={s.p}>A clear screenshot works best. Make sure the whole table is in the picture.</Text>
          <View style={{ marginTop: 28, gap: 14 }}>
            <Option icon="image" title="Choose from gallery" sub="Screenshots and saved photos" onPress={() => run(false)} />
            <Option icon="camera" title="Take a photo" sub="Hold the phone straight above the page" onPress={() => run(true)} />
            <Option icon="edit-2" title="Add duties manually" sub="Pick the dates yourself, no picture needed" onPress={onManual} />
          </View>
          {!!error && (
            <View style={s.error}>
              <Feather name="alert-circle" size={18} color={C.emerald} />
              <Text style={s.errorT}>{error}</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  h1: { fontFamily: F.sansBold, fontSize: 32, lineHeight: 38, color: C.text },
  p: { fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.muted, marginTop: 8 },
  option: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 28, padding: 18 },
  optIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: C.emeraldSoft, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  optT: { fontFamily: F.sansBold, fontSize: 17, color: C.text },
  optS: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 2 },
  error: { flexDirection: 'row', gap: 10, backgroundColor: C.surface, borderRadius: 16, padding: 14, marginTop: 22, alignItems: 'flex-start' },
  errorT: { flex: 1, fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.text },
  preview: { width: '100%', height: 400, borderRadius: 26, overflow: 'hidden', marginTop: 26, backgroundColor: C.surface },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: C.emerald, shadowColor: C.emerald, shadowOpacity: 1, shadowRadius: 12, elevation: 8 },
});