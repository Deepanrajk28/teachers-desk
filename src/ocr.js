import TextRecognition from '@react-native-ml-kit/text-recognition';

const DATE_RE = /(\d{1,2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{4})/;
const pad = (n) => String(n).padStart(2, '0');

const clean = (t) => t.replace(/[^A-Za-z]/g, '');

/**
 * Reads a chart photo and returns rows: [{ iso, ground, first, uncertain }]
 * Strategy: find every date, then collect the capital-letter initials that sit
 * on the same horizontal band to the right of it (Ground floor, then First floor).
 */
export async function readChart(uri) {
  const result = await TextRecognition.recognize(uri);
  const els = [];
  for (const b of result.blocks || [])
    for (const l of b.lines || [])
      for (const e of l.elements || [])
        if (e.frame) els.push({ text: e.text.trim(), left: e.frame.left, cx: e.frame.left + e.frame.width / 2, cy: e.frame.top + e.frame.height / 2, h: e.frame.height });

  const rows = {};
  for (const d of els) {
    const m = d.text.match(DATE_RE);
    if (!m) continue;
    const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) continue;
    const iso = `${year}-${pad(month)}-${pad(day)}`;
    if (rows[iso]) continue;

    const band = els
      .filter((e) => e !== d && e.left > d.cx && Math.abs(e.cy - d.cy) < d.h * 0.7)
      .sort((a, b) => a.left - b.left);
    const initials = band
      .map((e) => ({ raw: e.text, t: clean(e.text) }))
      .filter((x) => /^[A-Z]{2,3}$/.test(x.t) && x.raw === x.raw.toUpperCase())
      .map((x) => x.t);

    rows[iso] = { iso, ground: initials[0] || '', first: initials[1] || '', uncertain: initials.length !== 2 };
  }
  return Object.values(rows).sort((a, b) => (a.iso < b.iso ? -1 : 1));
}
