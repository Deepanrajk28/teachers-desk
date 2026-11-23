import AsyncStorage from '@react-native-async-storage/async-storage';
import { daysFromToday } from './dates';

const KEY = 'duty.v1';
export const DEFAULT_TIMES = [{ h: 18, m: 30 }, { h: 21, m: 30 }];
export const DEFAULT_MORNING = { on: false, time: { h: 6, m: 0 } };
const DEFAULT = { initial: '', times: DEFAULT_TIMES, morning: DEFAULT_MORNING, rows: {} };

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export async function saveState(state) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

export function isMine(row, initial) {
  if (row.override !== undefined) return row.override;
  return !!initial && (row.ground === initial || row.first === initial);
}

export function floorOf(row, initial) {
  if (initial && row.ground === initial) return 'Ground floor';
  if (initial && row.first === initial) return 'First floor';
  return row.manual ? 'Added by you' : 'Duty';
}

export function dutiesOf(state) {
  return Object.values(state.rows)
    .filter((r) => isMine(r, state.initial))
    .map((r) => ({ iso: r.iso, floor: floorOf(r, state.initial) }))
    .sort((a, b) => (a.iso < b.iso ? -1 : 1));
}

// Keep about six weeks of history so the 'Done' list works.
export function prune(rows) {
  const out = {};
  for (const [k, r] of Object.entries(rows)) if (daysFromToday(r.iso) >= -45) out[k] = r;
  return out;
}
