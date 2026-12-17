import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import JSZip from 'jszip';
import { parsePaper } from './ParsePaper';
import { newPaper, paperTotal, CLASSES } from './PaperModel';

// Reads a Word (.docx) question paper and rebuilds it as an editable paper.
// Everything happens on the phone. Headings, numbered questions, options, match
// tables and **bold** words are recognised; the section types are worked out by
// the same reader that is used for the handwriting scan.

/* ---------- a tiny XML reader (no DOMParser on the phone) ---------- */
const decode = (s) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function parseXml(xml) {
  const root = { name: '#', attrs: '', children: [] };
  const stack = [root];
  const re = /<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[5] !== undefined) { stack[stack.length - 1].children.push({ text: decode(m[5]) }); continue; }
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    const node = { name: m[2], attrs: m[3], children: [] };
    stack[stack.length - 1].children.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
}

const kids = (n, name) => n.children.filter((c) => c.name === name);
const kid = (n, name) => n.children.find((c) => c.name === name);

/* ---------- paragraphs -> text (bold runs become **word**) ---------- */
function runOf(r) {
  const rPr = kid(r, 'w:rPr');
  const b = rPr && kid(rPr, 'w:b');
  const bold = !!b && !/w:val="(0|false)"/.test(b.attrs);
  if (rPr && kid(rPr, 'w:bdr')) return { t: '_____', b: false }; // a drawn answer box
  let t = '';
  for (const c of r.children) {
    if (c.name === 'w:t') t += c.children.map((x) => x.text || '').join('');
    else if (c.name === 'w:tab') t += '\t';
    else if (c.name === 'w:br' || c.name === 'w:cr') t += '\n';
    else if (c.name === 'w:drawing' || c.name === 'w:pict' || c.name === 'mc:AlternateContent') t += ' [picture] ';
  }
  return { t, b: bold };
}

function segmentsOf(p) {
  const segs = [];
  const take = (n) => {
    for (const c of n.children) {
      if (c.name === 'w:r') segs.push(runOf(c));
      else if (c.name === 'w:hyperlink' || c.name === 'w:ins' || c.name === 'w:smartTag') take(c);
    }
  };
  take(p);
  return segs;
}

function paraText(p) {
  const merged = [];
  for (const s of segmentsOf(p)) {
    const last = merged[merged.length - 1];
    if (last && last.b === s.b) last.t += s.t; else merged.push({ ...s });
  }
  const real = merged.filter((s) => s.t.trim());
  const allBold = real.length > 0 && real.every((s) => s.b);
  let out = '';
  for (const s of merged) {
    if (allBold || !s.b || !s.t.trim()) { out += s.t; continue; }
    const lead = s.t.match(/^\s*/)[0];
    const trail = s.t.match(/\s*$/)[0];
    out += `${lead}**${s.t.trim()}**${trail}`;
  }
  return out.replace(/ /g, ' ');
}

/* ---------- body -> rows ---------- */
const NUM = /^\(?\d{1,3}[.)]$/;
const ROMAN = /^[IVXL]{1,5}[.)]$/;

function blockRows(node) {
  const rows = [];
  for (const c of node.children) {
    if (c.name === 'w:p') {
      for (const line of paraText(c).split('\n')) if (line.trim()) rows.push(line.replace(/\s+$/, '').replace(/^ +/, ''));
    } else if (c.name === 'w:tbl') rows.push(...tableRows(c));
    else if (c.name === 'w:sdt' || c.name === 'w:sdtContent' || c.name === 'w:body') rows.push(...blockRows(c));
  }
  return rows;
}

function tableRows(tbl) {
  const rows = [];
  for (const tr of kids(tbl, 'w:tr')) {
    const cells = kids(tr, 'w:tc').map(blockRows);
    const one = cells.length && cells.every((c) => c.length <= 1);
    const first = cells[0] && cells[0].length === 1 ? cells[0][0].trim() : '';
    if (one) {
      const parts = cells.map((c) => c[0] || '').filter((x) => x.trim());
      if (!parts.length) continue;
      if (ROMAN.test(first) && parts.length > 1) rows.push(`${parts[0]} ${parts[1]}${parts[2] ? ` : ${parts[2]}` : ''}`);
      else if (NUM.test(first) && parts.length > 1) rows.push(`${parts[0]} ${parts.slice(1).join('\t')}`);
      else rows.push(parts.join('\t'));
    } else if (NUM.test(first) && cells[1]) {
      rows.push(`${first} ${cells[1][0] || ''}`.trim(), ...cells[1].slice(1), ...cells.slice(2).flat());
    } else rows.push(...cells.flat());
  }
  return rows;
}

export function rowsFromXml(xml) {
  const doc = parseXml(xml);
  const body = doc.children.flatMap((c) => c.children || []).find((c) => c.name === 'w:body') || doc.children.find((c) => c.name === 'w:document')?.children.find((c) => c.name === 'w:body');
  if (!body) throw new Error('NOT_DOCX');
  const raw = blockRows(body);
  // a picture on its own line belongs to the line before it
  const rows = [];
  for (const r of raw) {
    if (/^\s*\[picture\]\s*$/.test(r) && rows.length) rows[rows.length - 1] += ' [picture]';
    else rows.push(r);
  }
  return rows;
}

/* ---------- rows -> paper ---------- */
const HEADING = /^\s*(?:\*\*)?[IVXL]{1,5}\s*[.)]\s*\S/;
const defaultYear = () => { const y = new Date().getFullYear(); return `${y}-${y + 1}`; };

export function paperFromRows(rows, header) {
  const at = rows.findIndex((r) => HEADING.test(r));
  if (at < 0) throw new Error('NO_SECTIONS');
  const top = rows.slice(0, at);

  const info = { cls: '', subject: '', exam: 'Summative Assessment', year: defaultYear(), totalMarks: '', duration: '', instructions: '' };
  let last = -1;
  top.forEach((r, i) => {
    const parts = r.split('\t').map((x) => x.trim());
    const cls = parts.find((x) => /^CLASS\s*:/i.test(x));
    if (cls) {
      info.cls = cls.replace(/^CLASS\s*:\s*/i, '').trim().toUpperCase();
      const mk = parts.find((x) => /^MARKS\s*:/i.test(x));
      if (mk) info.totalMarks = parseFloat(mk.replace(/^MARKS\s*:\s*/i, '')) || '';
      const mid = parts.filter((x) => x && x !== cls && x !== mk);
      if (mid.length) info.subject = mid[0];
      last = Math.max(last, i);
      return;
    }
    const time = r.match(/^\s*TIME\s*:\s*(.+)$/i);
    if (time) { info.duration = time[1].trim(); last = Math.max(last, i); return; }
    const ex = r.match(/^(.+?)\s+[–—-]\s+(\d{4}\s*[–—-]\s*\d{2,4})\s*$/);
    if (ex) { info.exam = ex[1].trim(); info.year = ex[2].replace(/\s+/g, ''); last = Math.max(last, i); }
  });
  info.instructions = top.slice(last + 1).filter((r) => !/^\s*TIME\s*:/i.test(r)).join('\n').trim();
  if (last < 0) info.instructions = '';

  const { sections, warnings } = parsePaper([rows.slice(at)]);
  if (!sections.length) throw new Error('NO_SECTIONS');
  const paper = { ...newPaper(header, info, 'restart'), sections };
  if (!info.totalMarks) paper.info.totalMarks = paperTotal(paper) || '';
  if (!CLASSES.includes(paper.info.cls)) warnings.unshift(`The class "${paper.info.cls || '?'}" was not found. Choose it in Details.`);
  if (!paper.info.subject) warnings.unshift('The subject was not found. Add it in Details.');
  return { paper, warnings };
}

/* ---------- pick the file ---------- */
export async function pickWordPaper(getHeader) {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  let xml;
  try {
    const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
    const zip = await JSZip.loadAsync(b64, { base64: true });
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('NOT_DOCX');
    xml = await f.async('string');
  } catch {
    throw new Error('NOT_DOCX');
  } finally {
    FileSystem.deleteAsync(asset.uri, { idempotent: true }).catch(() => {});
  }
  const rows = rowsFromXml(xml);
  if (!rows.some((r) => HEADING.test(r))) throw new Error('NO_SECTIONS');
  return paperFromRows(rows, await getHeader());
}