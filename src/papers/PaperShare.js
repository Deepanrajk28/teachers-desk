import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { uid } from './PaperModel';
import { loadPaper, savePaper } from './PaperStore';
import { removeFile } from './SchoolStore';

// A paper travels as ONE file (.tdpaper). Inside: the paper itself plus every
// image it uses (logo, cut-out pictures) written as text, so it opens on any phone.
const MAGIC = 'teachersdesk-paper';
const VERSION = 1;
const TAG = '@@tdfile:';

const isLocal = (v) => typeof v === 'string' && !!FileSystem.documentDirectory && v.startsWith(FileSystem.documentDirectory);
const cleanExt = (uri) => ((uri.split('?')[0].split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4)) || 'jpg';

// Walks the paper; every image file in the app's own folder is swapped for a tag.
async function pack(node, files, seen) {
  if (typeof node === 'string') {
    if (!isLocal(node)) return node;
    if (seen.has(node)) return seen.get(node);
    try {
      const data = await FileSystem.readAsStringAsync(node, { encoding: FileSystem.EncodingType.Base64 });
      const key = String(Object.keys(files).length);
      files[key] = { ext: cleanExt(node), data };
      seen.set(node, TAG + key);
      return TAG + key;
    } catch {
      seen.set(node, null); // missing file: drop the reference
      return null;
    }
  }
  if (Array.isArray(node)) return Promise.all(node.map((x) => pack(x, files, seen)));
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = await pack(node[k], files, seen);
    return out;
  }
  return node;
}

function unpack(node, map) {
  if (typeof node === 'string') return node.startsWith(TAG) ? map[node.slice(TAG.length)] ?? null : node;
  if (Array.isArray(node)) return node.map((x) => unpack(x, map));
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = unpack(node[k], map);
    return out;
  }
  return node;
}

const safeName = (t) => String(t || 'paper').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 50) || 'paper';

export async function sharePaper(paper) {
  const copy = { ...paper };
  // The handwritten page photos stay on the original phone (keeps the file small).
  delete copy.scanPages; delete copy.scanNotes; delete copy.scanOpen;
  delete copy.folderId; // folders belong to this phone only
  const files = {};
  const packed = await pack(copy, files, new Map());
  const body = JSON.stringify({ app: MAGIC, version: VERSION, paper: packed, files });
  const name = safeName(`${paper.info?.cls || ''} ${paper.info?.subject || ''} ${paper.info?.exam || ''}`);
  const uri = `${FileSystem.cacheDirectory}${name}.tdpaper`;
  await FileSystem.writeAsStringAsync(uri, body, { encoding: FileSystem.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) throw new Error('NO_SHARE');
  await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', dialogTitle: 'Send this paper', UTI: 'public.data' });
}

// Step 1: pick + read the file. Returns null if cancelled, else { paper, exists }.
export async function pickPaperFile() {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  let data;
  try {
    data = JSON.parse(await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 }));
  } catch {
    throw new Error('NOT_PAPER');
  } finally {
    FileSystem.deleteAsync(asset.uri, { idempotent: true }).catch(() => {});
  }
  if (!data || data.app !== MAGIC || !data.paper || !Array.isArray(data.paper.sections)) throw new Error('NOT_PAPER');
  if ((data.version || 1) > VERSION) throw new Error('NEWER');

  const dir = `${FileSystem.documentDirectory}imported/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const map = {};
  for (const key of Object.keys(data.files || {})) {
    const f = data.files[key];
    const ext = String(f.ext || 'jpg').replace(/[^a-z0-9]/gi, '').slice(0, 4) || 'jpg';
    const dest = `${dir}${uid()}.${ext}`;
    await FileSystem.writeAsStringAsync(dest, f.data, { encoding: FileSystem.EncodingType.Base64 });
    map[key] = dest;
  }
  const paper = unpack(data.paper, map);
  paper.header = paper.header || {};
  delete paper.folderId;
  const exists = !!(await loadPaper(paper.id));
  return { paper, exists };
}

// Step 2: save it. mode 'replace' overwrites the paper with the same id (it stays in its folder),
// 'copy' keeps both. folderId puts a new copy straight into the folder that is open.
export async function savePicked(paper, mode, folderId = null) {
  const now = Date.now();
  if (mode === 'replace') {
    const old = await loadPaper(paper.id);
    if (old?.header?.logoUri && old.header.logoUri !== paper.header.logoUri) await removeFile(old.header.logoUri);
    await savePaper({ ...paper, folderId: old?.folderId ?? folderId ?? null, updatedAt: now });
  } else {
    await savePaper({ ...paper, id: uid(), folderId: folderId ?? null, createdAt: now, updatedAt: now });
  }
}