import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { uid } from './PaperModel';
import { removeFile } from './SchoolStore';

// One storage entry per paper, so a large paper never affects the others.
const PREFIX = 'paper.v1.';
// Folders are one small list. A paper belongs to a folder through paper.folderId
// (no folderId = "Not in a folder"), so old papers keep working untouched.
const FOLDERS = 'folders.v1';

/* ---------- a new paper made inside a folder ---------- */
// "New paper here" and "Scan here" only remember the folder; the first time the new
// paper is saved it gets that folderId. This way the setup screen needs no change.
let pending = null; // { id, at }
export const setPendingFolder = (id) => { pending = id ? { id, at: Date.now() } : null; };
export const clearPendingFolder = () => { pending = null; };
const takePending = () => {
  const p = pending;
  pending = null;
  return p && Date.now() - p.at < 30 * 60 * 1000 ? p.id : null;
};

/* ---------- papers ---------- */
export async function listPapers() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const pairs = await AsyncStorage.multiGet(keys);
  const out = [];
  for (const [, raw] of pairs) {
    try { if (raw) out.push(JSON.parse(raw)); } catch {}
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadPaper(id) {
  const raw = await AsyncStorage.getItem(PREFIX + id);
  return raw ? JSON.parse(raw) : null;
}

export async function savePaper(paper) {
  let p = paper;
  // Only a brand-new paper (made in the last two minutes) can pick up the folder.
  if (p.folderId === undefined && Date.now() - (p.createdAt || 0) < 120000) {
    const f = takePending();
    p = f ? { ...paper, folderId: f } : paper;
  }
  await AsyncStorage.setItem(PREFIX + p.id, JSON.stringify(p));
}

// Each paper keeps its own copy of the logo, so changing the school profile
// (which deletes the old logo file) never affects saved papers.
export async function snapshotHeader(school) {
  const header = { ...school };
  if (!school.logoUri) return header;
  try {
    const ext = school.logoUri.split('.').pop();
    const dest = `${FileSystem.documentDirectory}school/paper-${uid()}.${ext}`;
    await FileSystem.copyAsync({ from: school.logoUri, to: dest });
    header.logoUri = dest;
  } catch {
    header.logoUri = null;
  }
  return header;
}

export async function deletePaper(paper) {
  await AsyncStorage.removeItem(PREFIX + paper.id);
  await removeFile(paper.header.logoUri);
}

// A copy stays in the same folder as the original.
export async function duplicatePaper(paper) {
  const copy = {
    ...JSON.parse(JSON.stringify(paper)),
    id: uid(),
    folderId: paper.folderId ?? null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    header: await snapshotHeader(paper.header),
  };
  copy.info.exam = `${copy.info.exam} (copy)`;
  await savePaper(copy);
}

/* ---------- folders ---------- */
export async function listFolders() {
  try {
    const raw = await AsyncStorage.getItem(FOLDERS);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.sort((a, b) => a.createdAt - b.createdAt) : [];
  } catch {
    return [];
  }
}

const writeFolders = (list) => AsyncStorage.setItem(FOLDERS, JSON.stringify(list));
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 40);

export async function createFolder(name, year) {
  const list = await listFolders();
  const folder = { id: uid(), name: clean(name), year: year || '', createdAt: Date.now() };
  await writeFolders([...list, folder]);
  return folder;
}

export async function updateFolder(id, name, year) {
  const list = await listFolders();
  await writeFolders(list.map((f) => (f.id === id ? { ...f, name: clean(name), year: year || '' } : f)));
}

// Moving only changes folderId; the paper itself is not touched.
export async function movePapers(ids, folderId) {
  for (const id of ids) {
    const p = await loadPaper(id);
    if (!p) continue;
    const next = { ...p, folderId: folderId || null };
    await AsyncStorage.setItem(PREFIX + id, JSON.stringify(next));
  }
}

// deleteContents false: the papers go back to "Not in a folder".
export async function deleteFolder(id, deleteContents) {
  const papers = (await listPapers()).filter((p) => p.folderId === id);
  if (deleteContents) for (const p of papers) await deletePaper(p);
  else await movePapers(papers.map((p) => p.id), null);
  const list = await listFolders();
  await writeFolders(list.filter((f) => f.id !== id));
}

// The academic year the teacher is probably in, e.g. "2026–2027" (June to May).
export function academicYears(now = new Date()) {
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return [start - 1, start, start + 1].map((y) => `${y}–${y + 1}`);
}