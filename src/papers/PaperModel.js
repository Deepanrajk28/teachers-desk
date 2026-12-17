// The single source of truth for a question paper. The editor, and later the PDF,
// Word export and OCR, all read this structure.

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const CLASSES = ['LKG', 'UKG', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// numbered: prints 1. 2. 3.  |  unnumbered types are one activity (grid, boxes...)
export const TYPES = [
  { id: 'mcq', label: 'Choose the answer', hint: 'Question with A, B, C, D', numbered: true },
  { id: 'fill', label: 'Fill in the blanks', hint: 'Sentence with blanks', numbered: true },
  { id: 'missing', label: 'Missing letters', hint: 'A _ P L E', numbered: true },
  { id: 'series', label: 'Complete the series', hint: 'I _ K _ M', numbered: false },
  { id: 'jumbled', label: 'Jumbled words', hint: 'ISHF - ______', numbered: true },
  { id: 'wordline', label: 'Word and answer line', hint: 'Ball - ______', numbered: true },
  { id: 'odd', label: 'Circle the odd one out', hint: 'Dog, cat, frog', numbered: true },
  { id: 'grid', label: 'Circle or colour the letter', hint: 'Rows of letters', numbered: false },
  { id: 'boxes', label: 'Write in the boxes', hint: 'Empty answer boxes', numbered: false },
  { id: 'match', label: 'Match the following', hint: 'Two columns', numbered: false },
  { id: 'short', label: 'Short answer', hint: 'Question with lines (0 lines for oral)', numbered: true },
  { id: 'long', label: 'Long answer', hint: 'Question with many lines', numbered: true },
  { id: 'draw', label: 'Draw / diagram', hint: 'Question with blank space', numbered: true },
  { id: 'passage', label: 'Passage / paragraph', hint: 'Reading text, not numbered', numbered: false },
  { id: 'heading', label: 'Sub-heading', hint: 'e.g. Answer the following', numbered: false },
];
// Text blocks never take a number or marks.
export const isTextBlock = (q) => q.type === 'passage' || q.type === 'heading';
export const typeOf = (id) => TYPES.find((t) => t.id === id) || TYPES[0];

export function newQuestion(type) {
  const base = { id: uid(), type, text: '', marks: null, gap: 'normal', pic: null, picSize: 'm', picSide: 'below' };
  const extra = {
    mcq: { options: ['', '', '', ''], layout: 'row' },
    missing: { word: '', hidden: [] },
    series: { items: '', boxed: false },
    odd: { words: ['', '', ''] },
    grid: { rows: '', shape: 'none', answers: 1 },
    boxes: { count: 5, perRow: 5 },
    match: { pairs: [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }], answer: 'none' },
    short: { lines: 2 },
    long: { lines: 8 },
    draw: { space: 'm' },
    passage: { title: '', restart: true },
    heading: { restart: false },
  };
  return { ...base, ...(extra[type] || {}) };
}

// A new question follows the first question of its section (type and layout).
const LAYOUT_KEYS = ['layout', 'shape', 'answer', 'lines', 'perRow', 'space', 'gap', 'picSide', 'boxed'];
// Question types that can show the picture on the left of the text.
export const LEFT_TYPES = ['mcq', 'fill', 'short', 'long', 'wordline', 'jumbled'];
export const picLeft = (q) => !!q.pic && q.picSide === 'left' && LEFT_TYPES.includes(q.type);
export function likeQuestion(first) {
  const q = newQuestion(first.type);
  LAYOUT_KEYS.forEach((k) => { if (k in q && first[k] !== undefined) q[k] = first[k]; });
  return q;
}

export const hasLeft = (p) => !!(p.left.trim() || p.leftPic);
export const hasRight = (p) => !!(p.right.trim() || p.rightPic);

export const newSection = () => ({ id: uid(), numeral: '', title: '', marksMode: 'each', marksEach: 1, fixedMarks: 0, fixedFormat: 'total', fixedCount: 5, wordBank: '', questions: [] });

export const newPaper = (header, info, numbering) => ({
  id: uid(),
  version: 1,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  header,
  info,
  numbering, // 'restart' | 'continue'
  sections: [],
});

export const words = (t) => (t || '').split(/[\s,]+/).filter(Boolean);
export const isBlank = (t) => /^_+$/.test(t);

// How many answers a question contains (used for count x marks = total).
export function unitsOf(q) {
  if (isTextBlock(q)) return 0;
  if (q.type === 'match') return Math.max(1, q.pairs.filter((p) => hasLeft(p) || hasRight(p)).length);
  if (q.type === 'series') return Math.max(1, words(q.items).filter(isBlank).length);
  if (q.type === 'boxes') return q.count;
  if (q.type === 'grid') return q.answers;
  return 1;
}

const round = (n) => Math.round(n * 100) / 100;
const hasOwn = (q) => q.marks !== null && q.marks !== undefined;
export const questionMarks = (sec, q) => (hasOwn(q) ? q.marks : round(unitsOf(q) * sec.marksEach));
export const isFixed = (sec) => sec.marksMode === 'fixed';
export const isFormula = (sec) => isFixed(sec) && sec.fixedFormat === 'formula';
export const sectionTotal = (sec) => (isFormula(sec) ? round((Number(sec.fixedCount) || 0) * (Number(sec.marksEach) || 0)) : isFixed(sec) ? round(Number(sec.fixedMarks) || 0) : round(sec.questions.reduce((a, q) => a + questionMarks(sec, q), 0)));
export const paperTotal = (p) => round(p.sections.reduce((a, s) => a + sectionTotal(s), 0));

export function marksLabel(sec) {
  const total = sectionTotal(sec);
  if (isFormula(sec)) return `${sec.fixedCount}×${sec.marksEach}=${total}`; // e.g. 5×1=5
  if (isFixed(sec)) return `${total}`; // total only, e.g. 5
  if (!sec.questions.length) return '';
  if (sec.questions.some(hasOwn)) return `${total}`;
  const count = sec.questions.reduce((a, q) => a + unitsOf(q), 0);
  return count ? `${count}×${sec.marksEach}=${total}` : '';
}

export function roman(n) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of map) while (n >= v) { out += r; n -= v; }
  return out;
}
export const numeralOf = (sec, index) => sec.numeral.trim() || roman(index + 1);

// { questionId: number } for every numbered question.
export function numberMap(paper) {
  const out = {};
  let n = 0;
  paper.sections.forEach((sec) => {
    if (paper.numbering === 'restart') n = 0;
    sec.questions.forEach((q) => {
      // a passage can restart the numbers, so its questions begin at 1
      if (q.restart && paper.numbering === 'restart') n = 0;
      if (typeOf(q.type).numbered) out[q.id] = ++n;
    });
  });
  return out;
}

// ---- Passage form: passage, optional heading and its questions are made together ----
export const newSub = (prev) => ({ type: prev?.type || 'short', text: '', options: ['', '', '', ''], lines: prev?.lines ?? 2 });

export function subProblem(subs) {
  for (let i = 0; i < subs.length; i++) {
    const x = subs[i];
    if (!x.text.trim()) continue; // empty rows are ignored
    if (x.type === 'mcq' && x.options.filter((o) => o.trim()).length < 2) return `Question ${i + 1}: add at least two options.`;
    if (x.type === 'fill' && !x.text.includes('_')) return `Question ${i + 1}: add a blank (______).`;
  }
  return null;
}

// Turns the passage form into the blocks that go into the section, in order.
export function passageBundle(q) {
  const { subs = [], headingText = '', ...passage } = q;
  const out = [{ ...passage, marks: null }];
  if (headingText.trim()) out.push({ ...newQuestion('heading'), text: headingText.trim() });
  subs.filter((x) => x.text.trim()).forEach((x) => {
    out.push({
      ...newQuestion(x.type),
      text: x.text.trim(),
      ...(x.type === 'mcq' ? { options: x.options } : {}),
      ...(x.type === 'short' ? { lines: x.lines } : {}),
    });
  });
  return out;
}

// A sub-heading is kept together with the question that follows it.
export function questionGroups(sec) {
  const out = [];
  let pending = [];
  sec.questions.forEach((q) => {
    if (q.type === 'heading') pending.push(q);
    else { out.push([...pending, q]); pending = []; }
  });
  if (pending.length) out.push(pending);
  return out;
}

export function move(list, index, delta) {
  const j = index + delta;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

export const copyQuestion = (q) => ({ ...JSON.parse(JSON.stringify(q)), id: uid() });