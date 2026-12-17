// Reads handwriting with Google Gemini (free key from aistudio.google.com).
// It only TRANSCRIBES the photo into lines of text. The same parser and the same check screen
// as the phone reader then build the section, so both readers behave the same way.
import * as FileSystem from 'expo-file-system';
import { loadGemini, saveGemini, DEFAULT_MODELS } from './GeminiStore';
import { readPages } from './ReadPages';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

const PROMPT = `You are transcribing a photo of a handwritten school question paper (English). Copy the text exactly as written, line by line.
Rules:
- Output only the text, one line per line. No explanations, no markdown, no code fences.
- Keep question numbers (1. 2. 3.), roman numerals (I, II, III, IV), option markers like (a) (b) (c), and the marks in brackets such as (5).
- Do not correct spelling or fix mistakes. Copy the letters as written, including jumbled words and letters spaced apart.
- Write every blank or answer line as ______
- Where two columns sit on the same row (for example a matching exercise), put a TAB character between them.
- Where a picture or drawing appears, write [picture] in its place.
- Ignore the notebook brand logo, page borders, "Date" and "Page" boxes, and finger or table edges.`;

export class GeminiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

async function call(model, key, parts, signal) {
  let res;
  try {
    res = await fetch(`${BASE}${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0, maxOutputTokens: 8192 } }),
      signal,
    });
  } catch (e) {
    throw new GeminiError('NET', e?.name === 'AbortError' ? 'It took too long.' : 'No internet connection.');
  }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const msg = data?.error?.message || `Error ${res.status}`;
    if (res.status === 429) throw new GeminiError('LIMIT', 'The free limit was reached. Try again in a minute.');
    if (res.status === 404 || /not found|not supported|no longer available/i.test(msg)) throw new GeminiError('MODEL', msg);
    if (res.status === 400 && /api key/i.test(msg)) throw new GeminiError('KEY', 'The key was not accepted.');
    if (res.status === 401 || res.status === 403) throw new GeminiError('KEY', 'The key was not accepted or is not allowed.');
    throw new GeminiError('OTHER', msg);
  }
  const text = (data?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  if (!text.trim()) throw new GeminiError('OTHER', 'Gemini returned no text.');
  return text;
}

// Tries the chosen model first, then the others, because model names change over time.
async function withModels(g, parts) {
  const list = [...new Set([g.model, g.good, ...DEFAULT_MODELS].filter(Boolean))];
  let last;
  for (const model of list) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const text = await call(model, g.key, parts, ctrl.signal);
      if (model !== g.good) saveGemini({ good: model }).catch(() => {});
      return text;
    } catch (e) {
      last = e;
      if (e.code !== 'MODEL') throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new GeminiError('MODEL', 'No Gemini model was available. Type a model name in the Gemini setup.');
}

export const cleanRows = (text) =>
  text.replace(/```[a-z]*\n?/gi, '').split('\n').map((r) => r.replace(/\s+$/, '')).filter((r) => r.trim());

export async function geminiRows(page, g) {
  const data = await FileSystem.readAsStringAsync(page.uri, { encoding: FileSystem.EncodingType.Base64 });
  const text = await withModels(g, [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data } }]);
  return cleanRows(text);
}

// Used by "Save and test" in the setup sheet.
export async function testGemini(g) {
  const text = await withModels(g, [{ text: 'Reply with the single word OK.' }]);
  return /ok/i.test(text);
}

// Reads one page: Gemini when a key is saved, otherwise (or if it fails) the phone reader.
// Never throws: returns { rows, engine: 'gemini' | 'phone' | 'none', note }.
export async function readAny(page) {
  const g = await loadGemini();
  let note = '';
  if (g.key) {
    try {
      return { rows: await geminiRows(page, g), engine: 'gemini', note: '' };
    } catch (e) {
      note = `Gemini could not read this (${e.message}) so the phone reader was used instead.`;
    }
  }
  try {
    const rows = (await readPages([page]))[0] || [];
    return { rows, engine: 'phone', note: note || (g.key ? '' : 'Read with the phone reader, which is not very accurate on handwriting. Add a Gemini key for better results.') };
  } catch (e) {
    const why = e?.message === 'NO_READER' ? 'The phone reader does not run in Expo Go. Use the installed app.' : `The phone reader failed (${e?.message || 'unknown'}).`;
    return { rows: [], engine: 'none', note: `${note} ${why} You can type the lines yourself.`.trim() };
  }
}