import React, { useState } from 'react';
import { View, Text, Image, ScrollView, Pressable, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

// Shows the handwritten pages so the teacher can compare them with the typed paper.
export default function ScanViewer({ pages, notes, onClose }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [zoom, setZoom] = useState(1);
  const w = (width - 24) * zoom;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#04130F', paddingTop: insets.top + 8 }}>
        <View style={s.head}>
          <Text style={s.title}>Handwritten pages</Text>
          <Pressable onPress={() => setZoom((z) => Math.max(1, z - 0.5))} style={s.z}><Text style={s.zT}>−</Text></Pressable>
          <Pressable onPress={() => setZoom((z) => Math.min(3, z + 0.5))} style={s.z}><Text style={s.zT}>+</Text></Pressable>
          <Pressable onPress={onClose} style={{ padding: 8 }}><Text style={s.close}>Close</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 30 }}>
          {!!notes?.length && (
            <View style={s.notes}>
              <Text style={s.noteH}>Please check</Text>
              {notes.map((n, i) => <Text key={i} style={s.note}>• {n}</Text>)}
            </View>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={zoom > 1}>
            <View>
              {pages.map((p, i) => (
                <View key={p.id || i} style={{ marginBottom: 16 }}>
                  <Text style={s.pageNo}>Page {i + 1}</Text>
                  <Image source={{ uri: p.uri }} resizeMode="contain" style={{ width: w, height: w * (p.height / p.width), borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)' }} />
                </View>
              ))}
            </View>
          </ScrollView>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  title: { flex: 1, fontFamily: F.sansBold, fontSize: 20, color: C.text },
  z: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  zT: { fontFamily: F.sansBold, fontSize: 20, color: C.text },
  close: { fontFamily: F.sansBold, fontSize: 15, color: C.emerald },
  pageNo: { fontFamily: F.sansBold, fontSize: 14, color: C.muted, marginBottom: 6 },
  notes: { borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,184,77,0.5)', backgroundColor: 'rgba(255,184,77,0.1)', padding: 12, marginBottom: 14 },
  noteH: { fontFamily: F.sansBold, fontSize: 14, color: C.text, marginBottom: 4 },
  note: { fontFamily: F.sans, fontSize: 13, color: C.text, lineHeight: 19 },
});