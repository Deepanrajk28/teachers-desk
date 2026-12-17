import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';

const KEY = 'school.v1';

// The "header" part of the school profile is what each question paper will copy
// (snapshot) when it is created, so editing the profile later never changes old papers.
export const DEFAULT_SCHOOL = {
  name: '',
  subtitle: '', // second line, e.g. "(A Unit of ...)"
  address: '',
  contact: '',
  logoUri: null,
  logoPosition: 'left', // left | center | right
  logoSize: 'm', // s | m | l
  nameAlign: 'center', // left | center | right
  nameSize: 20, // pt
  nameBold: true,
  nameUpper: true,
  separator: 'thin', // none | thin | thick | double
  spacing: 'normal', // compact | normal | roomy
};

export const LOGO_PT = { s: 44, m: 62, l: 82 };
export const GAP_PT = { compact: 4, normal: 8, roomy: 14 };

// Text sizes in points. The preview, PDF and Word export must all use these.
export const headerSizes = (nameSize) => ({
  name: nameSize,
  subtitle: Math.max(11, Math.round(nameSize * 0.8)),
  small: Math.max(10, Math.round(nameSize * 0.68)),
});

export async function loadSchool() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SCHOOL, ...JSON.parse(raw) } : DEFAULT_SCHOOL;
  } catch {
    return DEFAULT_SCHOOL;
  }
}

export async function saveSchool(school) {
  await AsyncStorage.setItem(KEY, JSON.stringify(school));
}

export const hasSchool = (s) => !!(s && s.name && s.name.trim());

// Copies the picked image into the app's own folder so it survives cache clean-ups.
export async function importLogo(pickedUri) {
  const dir = `${FileSystem.documentDirectory}school/`;
  try {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  } catch {}
  const ext = (pickedUri.split('?')[0].split('.').pop() || 'jpg').toLowerCase().slice(0, 4);
  const dest = `${dir}logo-${Date.now()}.${ext}`;
  await FileSystem.copyAsync({ from: pickedUri, to: dest });
  return dest;
}

export async function removeFile(uri) {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {}
}