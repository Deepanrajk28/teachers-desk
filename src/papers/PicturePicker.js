import React from 'react';
import { View, Text, Image, Pressable, StyleSheet, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { C, F } from '../theme';
import { Sheet, Link } from './FormBits';
import Picture from './Picture';
import { PICTURES } from './Pictures';
import { uid } from './PaperModel';
import CropEditor from './CropEditor';

// Copies the chosen image into the app's folder so the paper keeps it.
async function importPicture() {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.7 });
  if (res.canceled || !res.assets?.length) return null;
  const from = res.assets[0].uri;
  const dir = `${FileSystem.documentDirectory}pictures/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const ext = (from.split('?')[0].split('.').pop() || 'jpg').toLowerCase().slice(0, 4);
  const to = `${dir}${uid()}.${ext}`;
  await FileSystem.copyAsync({ from, to });
  return to;
}

export default function PicturePicker({ onPick, onClose, scanPages }) {
  const [cropPage, setCropPage] = React.useState(null);
  const fromPage = async (np) => {
    try {
      const dir = `${FileSystem.documentDirectory}pictures/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      const to = `${dir}${uid()}.jpg`;
      await FileSystem.copyAsync({ from: np.uri, to });
      setCropPage(null);
      onPick(to);
    } catch {
      setCropPage(null);
      Alert.alert('Could not add the picture', 'Please try again.');
    }
  };
  const upload = async () => {
    try {
      const uri = await importPicture();
      if (uri) onPick(uri);
    } catch {
      Alert.alert('Could not add the picture', 'Please try another one.');
    }
  };

  return (
    <Sheet title="Choose a picture" onClose={onClose}>
      <Link label="+ Upload from phone" onPress={upload} />
      {!!scanPages?.length && (
        <>
          <Text style={s.from}>Cut a picture out of your scanned pages</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {scanPages.map((pg, i) => (
              <Pressable key={pg.id || i} onPress={() => setCropPage(pg)} style={s.page}>
                <Image source={{ uri: pg.uri }} style={{ width: 90, height: 90 * (pg.height / pg.width) > 130 ? 130 : 90 * (pg.height / pg.width) }} resizeMode="contain" />
                <Text style={s.name}>Page {i + 1}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[s.from, { marginTop: 18 }]}>Built-in pictures</Text>
        </>
      )}
      <View style={s.grid}>
        {PICTURES.map((p) => (
          <Pressable key={p.id} onPress={() => onPick(`b:${p.id}`)} style={s.cell}>
            <View style={s.paper}><Picture source={`b:${p.id}`} size={56} /></View>
            <Text style={s.name}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      {cropPage && <CropEditor page={cropPage} onCancel={() => setCropPage(null)} onDone={fromPage} />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '25%', alignItems: 'center', marginTop: 12 },
  paper: { backgroundColor: '#fff', borderRadius: 12, padding: 6 },
  from: { fontFamily: F.sansBold, fontSize: 14, color: C.text, marginTop: 14, marginBottom: 8 },
  page: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 10, padding: 6 },
  name: { fontFamily: F.sans, fontSize: 12, color: C.muted, marginTop: 4 },
});