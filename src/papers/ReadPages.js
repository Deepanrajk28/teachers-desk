// Reads photographed pages with the phone's own text reader (Google ML Kit, no internet, no key).
// Returns the text of every page as rows, top to bottom. A big gap inside a row becomes a tab,
// so "Cardiology      Neem oil" can later be split into a matching pair.

let mod; // undefined = not tried yet, null = not available
function reader() {
  if (mod === undefined) {
    try { mod = require('@react-native-ml-kit/text-recognition').default; } catch { mod = null; }
  }
  return mod;
}

export const readerAvailable = () => !!reader();

function rowsOf(result) {
  const lines = [];
  for (const b of result?.blocks || [])
    for (const l of b.lines || []) {
      const text = (l.text || '').replace(/\s+/g, ' ').trim();
      if (!text || !l.frame) continue;
      const { left, top, width, height } = l.frame;
      lines.push({ text, left, right: left + width, cy: top + height / 2, h: Math.max(height, 1) });
    }
  lines.sort((a, b) => a.cy - b.cy);

  const rows = [];
  for (const l of lines) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(l.cy - row.cy) < 0.55 * Math.max(l.h, row.h)) {
      row.parts.push(l);
      row.cy = (row.cy * (row.parts.length - 1) + l.cy) / row.parts.length;
      row.h = Math.max(row.h, l.h);
    } else rows.push({ parts: [l], cy: l.cy, h: l.h });
  }
  return rows.map((r) => {
    const parts = r.parts.sort((a, b) => a.left - b.left);
    let out = parts[0].text;
    for (let i = 1; i < parts.length; i++) {
      const gap = parts[i].left - parts[i - 1].right;
      out += (gap > 2.5 * r.h ? '\t' : ' ') + parts[i].text;
    }
    return out;
  });
}

// pages: [{uri}]. Calls onProgress(done, total). Throws Error('NO_READER') when the reader is missing.
export async function readPages(pages, onProgress) {
  const TR = reader();
  if (!TR || typeof TR.recognize !== 'function') throw new Error('NO_READER');
  const all = [];
  for (let i = 0; i < pages.length; i++) {
    onProgress?.(i, pages.length);
    let result;
    try {
      result = await TR.recognize(pages[i].uri);
    } catch (e) {
      if (/null|undefined|native|not (found|linked|available)|linking/i.test(String(e?.message))) throw new Error('NO_READER');
      throw e;
    }
    all.push(rowsOf(result));
  }
  onProgress?.(pages.length, pages.length);
  return all;
}