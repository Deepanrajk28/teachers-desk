// Turns the rows read from the photos into sections and questions of our paper model.
// It relies on how question papers are written (I. II. III., "(5)", 1. 2. 3., (a) (b) (c)),
// so a wrongly read letter does not break the structure.
import { newSection, newQuestion, unitsOf, uid, LEFT_TYPES } from './PaperModel';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const KEYWORDS = /(choose|fill|match|rearrange|jumbled|answer|true|false|read|write|saying|oral|draw|complete|circle|tick|identify|define|name|give|translate|find|arrange|underline|correct|punctuat|form |make|label|spell|unscramble|abbreviation|select|state|explain|differentiate|expand|opposite|plural|synonym|homonym)/i;
const BLANK = /_{2,}|[-–—~]{3,}|\.{4,}/g;
const BL = '______';

const romanValue = (tok) => {
  const t = tok.replace(/[l1|!]/g, 'I').replace(/Ⅰ/g, 'I').toUpperCase();
  const i = ROMAN.indexOf(t);
  return i < 0 ? 0 : i + 1;
};

function marksOf(raw) {
  let t = raw.trim();
  const f = t.match(/\(?\s*(\d{1,2})\s*[x×X*]\s*(\d{1,2}(?:\.5)?)\s*=\s*(\d{1,3})\s*\)?\s*$/);
  if (f) return { title: t.slice(0, f.index), formula: { count: +f[1], each: +f[2], total: +f[3] } };
  const m = t.match(/[\(\[]\s*(\d{1,3})\s*[\)\]]?\s*$/);
  if (m) return { title: t.slice(0, m.index), total: +m[1] };
  return { title: t };
}

const cleanTitle = (t) => t.replace(/\t/g, ' ').replace(/[\s:：.\-–—]+$/g, '').replace(/\s+/g, ' ').trim();

function headingOf(row) {
  const m = row.match(/^\s*([IVXivxl1|!Ⅰ]{1,5})\s*[.):\-]?\s+(.+)$/s);
  if (!m || !romanValue(m[1])) return null;
  const { title, total, formula } = marksOf(m[2]);
  if (total === undefined && !formula) {
    // no marks in the line: only accept a clear roman number ("1. Homonyms :" is a question, not a section)
    if (!KEYWORDS.test(title) || /[l1|!]/.test(m[1]) || /^\s*\d/.test(row)) return null;
  }
  return { numeral: romanValue(m[1]), title: cleanTitle(title), total, formula };
}

const itemOf = (row, first) => {
  const m = row.match(/^\s*(\d{1,2}|[lI|])\s*[.)]+\s*(.*)$/s);
  if (!m) return null;
  if (/^[lI|]$/.test(m[1]) && !first) return null;
  return { n: /^\d/.test(m[1]) ? +m[1] : 1, text: m[2] };
};

const OPT = /\(\s*([a-dA-D])\s*\)|(?:^|\s)([a-dA-D])\)/g;
function splitOptions(text) {
  const marks = [...text.matchAll(OPT)].map((m) => ({ i: m.index + (m[0].length - m[0].trimStart().length), end: m.index + m[0].length, label: (m[1] || m[2]).toLowerCase() }));
  if (marks.length < 2 || marks[0].label !== 'a') return null;
  const stem = text.slice(0, marks[0].i).trim();
  const options = marks.map((mk, k) => text.slice(mk.end, k + 1 < marks.length ? marks[k + 1].i : text.length).trim());
  return { stem, options };
}

const blanks = (t) => t.replace(BLANK, BL);

export const KINDS = [
  { id: 'auto', label: 'Automatic (from the headings)' },
  { id: 'match', label: 'Match the following' },
  { id: 'wordline', label: 'Word and answer line' },
  { id: 'jumbled', label: 'Jumbled words' },
  { id: 'mcq', label: 'Choose the answer' },
  { id: 'fill', label: 'Fill in the blanks' },
  { id: 'grid', label: 'Circle words' },
  { id: 'series', label: 'Missing letters' },
  { id: 'boxes', label: 'Write in the boxes' },
  { id: 'short', label: 'Short answers' },
];

export function kindOf(title) {
  const t = title.toLowerCase();
  if (/saying|oral|recite|rhyme|speak/.test(t)) return 'oral';
  if (/read/.test(t) && /(story|passage|paragraph|poem|comprehension)/.test(t)) return 'passage';
  if (/match/.test(t)) return 'match';
  if (/rearrange|jumbled|unscramble|arrange the (letters|words)|form the word/.test(t)) return 'jumbled';
  if (/true/.test(t) && /false/.test(t)) return 'truefalse';
  if (/choose|tick|select|correct answer|correct word|best answer/.test(t)) return 'mcq';
  if (/missing/.test(t)) return 'series';
  if (/preposition|fill|blank/.test(t)) return 'fill';
  if (/write/.test(t) && /(alphabet|letters|cursive|numbers)/.test(t)) return 'boxes';
  if (/circle/.test(t)) return 'grid';
  if (/(add\b|one and many|singular|plural|opposite|past tense|rhym)/.test(t)) return 'wordline';
  if (/fill/.test(t) && /blank/.test(t)) return 'fill';
  if (/draw/.test(t)) return 'draw';
  return 'short';
}

function makeQuestion(kind, raw, warn) {
  const text = raw.trim();
  if (kind === 'jumbled') {
    // an answer written beside the word ("S d o r b - sob") is not part of the question
    const w = text.split(/\s[-–—]\s/)[0].replace(/[-–—:_.\s]+$/g, '').replace(/^[-–—:\s]+/g, '').toUpperCase();
    return { ...newQuestion('jumbled'), text: w };
  }
  if (kind === 'mcq') {
    const sp = splitOptions(text.replace(/\n/g, ' '));
    if (sp) {
      const opts = [...sp.options];
      while (opts.length < 4) opts.push('');
      return { ...newQuestion('mcq'), text: blanks(sp.stem), options: opts.slice(0, 4) };
    }
    const slash = text.split(/\s*\/\s*/).map((x) => x.replace(/^[-–—:\s]+/, '').trim()).filter(Boolean);
    if (slash.length >= 2 && !text.includes('\n')) {
      let stem = '';
      const dash = slash[0].match(/^(.*?)\s[-–—]\s(.+)$/); // "6 - Fix / Six": text before the dash is the question
      if (dash) { stem = dash[1].trim(); slash[0] = dash[2].trim(); }
      const opts = [...slash];
      while (opts.length < 4) opts.push('');
      return { ...newQuestion('mcq'), text: stem, options: opts.slice(0, 4) };
    }
    warn('A choose-the-answer question had no (a) (b) (c) options, so it was added as a plain question.');
    return { ...newQuestion(BLANK.test(text) ? 'fill' : 'short'), text: blanks(text) };
  }
  if (kind === 'fill') {
    let t = blanks(text).replace(/^[-–—:\s]+/, '');
    if (!t.includes('_')) t = t.replace(/[-–—_.\s]+$/, '') + ' ' + BL;
    return { ...newQuestion('fill'), text: t };
  }
  if (kind === 'wordline') return { ...newQuestion('wordline'), text: text.replace(/^[-–—:\s]+/, '').replace(/[-–—:_.\s]+$/g, '') };
  if (kind === 'truefalse' || kind === 'oral') return { ...newQuestion('short'), text: blanks(text), lines: 0 };
  if (kind === 'draw') return { ...newQuestion('draw'), text: blanks(text) };
  return { ...newQuestion('short'), text: blanks(text) };
}

function pairOf(raw) {
  const t = raw.replace(/^\s*\d{1,2}\s*[.)]+\s*/, '').trim();
  let left = t, right = '';
  if (/^[-–—]\s/.test(t)) { left = ''; right = t.replace(/^[-–—]\s*/, ''); } else if (t.includes('\t')) [left, right] = [t.split('\t')[0], t.split('\t').slice(1).join(' ')];
  else {
    const m = t.match(/\s[-–—:]\s?|[-–—]\s/);
    if (m) { left = t.slice(0, m.index); right = t.slice(m.index + m[0].length); }
  }
  return { left: left.replace(/[-–—:\s]+$/, '').trim(), right: right.trim() };
}

// After more lines are added to a section, work out the marks again from the heading's total.
export function retuneMarks(sec) {
  const units = sec.questions.reduce((a, q) => a + unitsOf(q), 0);
  const total = sec.scanTotal;
  if (!total || !units || !Number.isInteger((total / units) * 2)) return sec;
  if (sec.marksMode === 'each' || (sec.marksMode === 'fixed' && sec.fixedFormat === 'total')) return { ...sec, marksMode: 'each', marksEach: total / units };
  return sec;
}

// Which reading kind a section already has, from its first question.
export function kindOfSection(sec) {
  const t = sec.questions.find((q) => !['passage', 'heading'].includes(q.type))?.type;
  return ['match', 'wordline', 'jumbled', 'mcq', 'fill', 'grid', 'series', 'boxes'].includes(t) ? t : kindOf(sec.title || '');
}

export function parsePaper(pageRows, opts = {}) {
  // A short first line on a page ("GK.", "M.I") is the notebook title, not a question.
  const rows = pageRows.flatMap((pg) => {
    const list = pg.map((r) => r.replace(/\r/g, '').replace(/\[\s*picture\s*\]/gi, ' \u27E6p\u27E7 ')).filter((r) => r.trim());
    const first = list[0]?.trim() || '';
    const looksTitle = first.length <= 12 && !headingOf(first) && !itemOf(first, false) && !/^\(?[a-hA-H]\s*\)/.test(first);
    return looksTitle && !opts.single ? list.slice(1) : list;
  });
  const sections = [];
  const warnings = [];
  const lead = []; // lines before the first heading (a section continued from the previous page)
  let cur = null; // { sec, kind, items:[], passage:[], open:null, head:{...} }

  const closeItem = () => {
    if (!cur?.open) return;
    const o = cur.open;
    o.pic = /\u27E6p\u27E7/.test(o.raw);
    o.raw = o.raw.replace(/ *\u27E6p\u27E7 */g, ' ').trim();
    if (o.raw.replace(/[\s\-–—_.:]/g, '') || o.pic) cur.items.push(o); // empty lines such as a bare "3." are dropped
    cur.open = null;
  };
  const finish = () => {
    if (!cur) return;
    closeItem();
    const { sec, items, passage, head } = cur;
    let kind = cur.kind;
    // "Circle the correct word": picture or number on the left, "Lip / Sip" on the right. It prints like a match.
    if (kind === 'mcq' && items.length && items.every((x) => !splitOptions(x.raw.replace(/\n/g, ' '))) && items.filter((x) => /\//.test(x.raw)).length * 2 >= items.length) kind = 'match';
    if (kind === 'short' && items.length && items.filter((x) => /_{2,}/.test(x.raw)).length * 2 >= items.length) kind = 'fill';
    const label = `Section ${sections.length + 1}`;
    const warn = (m) => warnings.push(`${label}: ${m}`);
    const qs = [];
    let picNeeded = 0;
    if (kind === 'passage' && passage.length) qs.push({ ...newQuestion('passage'), text: passage.join(' ') });
    if (kind === 'match') {
      const pairs = items.map((x) => pairOf(x.raw)).filter((p) => p.left || p.right);
      const dashed = items.filter((x) => /^\s*(\d{1,2}\s*[.)]+\s*)?[-–—]\s|\s[-–—]\s?|[-–—]\s/.test(x.raw.replace(/\t/g, ' '))).length;
      if (pairs.length) qs.push({ ...newQuestion('match'), pairs, answer: dashed * 2 >= items.length ? 'dash' : 'none' });
      if (pairs.some((p) => !p.right)) warn('some matching pairs could not be split into two columns. Check the pairs.');
    } else if (kind === 'grid') {
      const rowsText = items.map((x) => x.raw.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      if (rowsText) qs.push({ ...newQuestion('grid'), rows: rowsText, answers: Math.max(1, head.total || 1) });
    } else if (kind === 'series') {
      const toks = items.flatMap((x) => x.raw.split(/[\s\t]+/)).filter(Boolean).map((t) => (/^[^A-Za-z0-9]+$/.test(t) && !/^_+$/.test(t) ? '_' : t));
      if (toks.length) qs.push({ ...newQuestion('series'), items: toks.join(' '), boxed: true });
      if (!toks.some((t) => /^_+$/.test(t))) warn('no blanks or boxes were found. Check which letters are missing.');
    } else if (kind === 'boxes') {
      const all = `${head.title} ${items.map((x) => x.raw).join(' ')}`.toLowerCase();
      const count = /a\s*(to|-)\s*z/.test(all) ? 26 : 10;
      qs.push({ ...newQuestion('boxes'), count, perRow: count > 10 ? 9 : 5 });
      warn('the number of boxes is a guess. Check it.');
    } else {
      items.forEach((x) => {
        const q = makeQuestion(kind === 'passage' || kind === 'oral' ? 'short' : kind, x.raw, warn);
        if (x.pic) { picNeeded++; if (LEFT_TYPES.includes(q.type)) q.picSide = 'left'; }
        qs.push(q);
      });
    }
    if (kind === 'match') picNeeded = items.filter((x) => x.pic).length;
    if (picNeeded) warn(`${picNeeded} item(s) have a picture in the photo. Open each one and use Add picture (you can cut it from your scanned page).`);
    sec.title = head.title;
    if (head.total !== undefined) sec.scanTotal = head.total;
    sec.questions = qs;
    const units = qs.reduce((a, q) => a + unitsOf(q), 0);
    if (head.formula) {
      Object.assign(sec, { marksMode: 'fixed', fixedFormat: 'formula', fixedCount: head.formula.count, marksEach: head.formula.each, fixedMarks: head.formula.total });
    } else if (head.total !== undefined) {
      const each = units ? head.total / units : 0;
      if (units && Number.isInteger(each * 2) && each > 0 && kind !== 'oral') {
        Object.assign(sec, { marksMode: 'each', marksEach: each });
      } else {
        Object.assign(sec, { marksMode: 'fixed', fixedFormat: 'total', fixedMarks: head.total, fixedCount: units || 5 });
        if (units) warn(`${head.total} marks for ${units} question(s) does not divide evenly, so the marks are set for the whole section. Check this.`);
      }
    } else warn('no marks were found in the heading. Check the marks.');
    sections.push(sec);
    cur = null;
  };

  for (const row of rows) {
    let h = headingOf(row);
    if (!h && opts.single && !opts.lead && !cur && !itemOf(row, true)) {
      // a photographed section: the first line is its heading, even without a roman number
      const m = marksOf(row.replace(/^\s*[IVXivxl1|!]{1,5}\s*[.):\-]?\s+(?=\S)/, ''));
      h = { numeral: 1, title: cleanTitle(m.title), total: m.total, formula: m.formula };
    }
    if (h) {
      finish();
      cur = { sec: { ...newSection(), id: uid() }, kind: opts.kind && opts.kind !== 'auto' ? opts.kind : kindOf(h.title), items: [], passage: [], open: null, head: h };
      continue;
    }
    if (!cur) { if (opts.lead) lead.push(row.replace(/ *\u27E6p\u27E7 */g, ' ').trim()); continue; } // title lines such as "GK." before the first section
    const it = itemOf(row, cur.items.length === 0 && !cur.open);
    if (it || ['match', 'grid', 'series'].includes(cur.kind)) {
      closeItem();
      cur.open = { raw: it ? it.text : row };
      continue;
    }
    if (cur.open) {
      const isSub = /^\s*\(?[a-hA-H]\s*\)/.test(row);
      const sep = cur.kind === 'mcq' ? ' ' : isSub ? '\n' : ' ';
      cur.open.raw += sep + row.trim();
    } else if (cur.kind === 'passage') cur.passage.push(row.trim());
    else if (cur.head.total === undefined && !cur.head.formula) {
      const m = marksOf(row);
      cur.head = { ...cur.head, title: cleanTitle(cur.head.title + ' ' + m.title), total: m.total, formula: m.formula };
    } else warnings.push(`A line was not placed: "${row.trim().slice(0, 40)}"`);
  }
  finish();
  if (!sections.length) warnings.push('No sections were found. The photos may be too unclear, or the headings need a roman number (I, II, III).');
  return { sections, warnings, lead };
}