import AsyncStorage from '@react-native-async-storage/async-storage';

// The key lives only on this phone. It is never put in the app code.
const K = 'gemini.v1';
export const DEFAULT_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];

export async function loadGemini() {
  try {
    const raw = await AsyncStorage.getItem(K);
    const v = raw ? JSON.parse(raw) : {};
    return { key: v.key || '', model: v.model || '', good: v.good || '' };
  } catch {
    return { key: '', model: '', good: '' };
  }
}

export async function saveGemini(patch) {
  const cur = await loadGemini();
  await AsyncStorage.setItem(K, JSON.stringify({ ...cur, ...patch }));
}

export const clearGemini = () => AsyncStorage.removeItem(K);