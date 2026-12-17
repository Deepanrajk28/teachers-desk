// Builds the A4 pages of a paper as HTML. No React Native imports here.
// All sizes are in points, the same numbers the editor preview uses.
import { typeOf, words, isBlank, numeralOf, marksLabel, numberMap, questionGroups, picLeft } from './PaperModel';
import { builtIn, svgOf } from './Pictures';
import { LOGO_PT, GAP_PT, headerSizes } from './SchoolStore';

const SPACE = { s: 90, m: 160, l: 260 };
const GAP = { small: 3, normal: 8, large: 18 };
const PIC = { s: 50, m: 80, l: 130 };
const BLANK = '__________';
const v = (pt) => `calc(${pt}pt * var(--s, 1))`;

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>');
const multi = (t) => esc(t).replace(/\n/g, '<br>');

// images: { fileUri: dataUri } for the logo and uploaded pictures
function pic(ref, size, images) {
  if (!ref) return '';
  const p = builtIn(ref);
  if (p) return svgOf(p).replace('<svg ', `<svg width="${size}pt" height="${size}pt" `);
  const src = images[ref];
  return src ? `<img src="${src}" style="width:${size}pt;height:${size}pt;object-fit:contain">` : '';
}

function inShape(shape, label) {
  const p = builtIn(`b:${shape}`);
  if (!p) return `<span style="font-size:14pt">${esc(label)}</span>`;
  const size = 56;
  return `<div style="position:relative;width:${size}pt;height:${size}pt">${pic(`b:${shape}`, size, {})}<div style="position:absolute;left:0;right:0;text-align:center;font-size:14pt;line-height:20pt;top:${(p.ty / 100) * size - 10}pt">${esc(label)}</div></div>`;
}

const cells = (list, perRow) => `<div class="wrap">${list.map((x) => `<div style="width:${100 / perRow}%;padding:${v(5)} 0">${x}</div>`).join('')}</div>`;

function body(q, images) {
  if (!picLeft(q)) return bodyInner(q, images);
  return `<div class="row mid"><div style="margin-right:10pt">${pic(q.pic, PIC[q.picSize || 'm'], images)}</div><div style="flex:1;min-width:0">${bodyInner({ ...q, pic: null }, images)}</div></div>`;
}

function bodyInner(q, images) {
  const text = q.text.trim() ? `<div>${multi(q.text.trim())}</div>` : '';
  const picture = q.pic ? `<div style="padding:4pt 0">${pic(q.pic, PIC[q.picSize || 'm'], images)}</div>` : '';
  const head = text + picture;
  switch (q.type) {
    case 'mcq':
      return `${head}<div class="${q.layout === 'row' ? 'wrap' : ''}">${q.options.filter((o) => o.trim()).map((o, i) => `<div style="${q.layout === 'row' ? 'width:25%' : ''}">${String.fromCharCode(65 + i)}) ${esc(o)}</div>`).join('')}</div>`;
    case 'fill':
      return `<div>${multi(q.text.replace(/_+/g, BLANK))}</div>${picture}`;
    case 'missing':
      return `${head}<div style="white-space:pre-wrap">${esc(q.word.split('').map((c, i) => (q.hidden.includes(i) ? '__' : c)).join('  '))}</div>`;
    case 'series': {
      const list = words(q.items);
      const perRow = list.length <= 12 ? Math.max(8, list.length) : 10;
      return head + cells(list.map((x) => `<span style="font-size:13pt">${isBlank(x) ? (q.boxed ? '<span style="display:inline-block;width:30pt;height:22pt;border:1pt solid #111;vertical-align:middle"></span>' : '_____') : esc(x)}</span>`), perRow);
    }
    case 'jumbled':
    case 'wordline':
      return `<div class="row"><div style="width:110pt">${esc(q.text)}</div><div style="width:24pt">–</div><div>${BLANK}${BLANK}</div></div>${picture}`;
    case 'odd':
      return `${head}<div class="row">${q.words.filter((w) => w.trim()).map((w) => `<div style="flex:1">${esc(w)}</div>`).join('')}</div>`;
    case 'grid': {
      const rows = q.rows.split('\n').map(words).filter((r) => r.length);
      const cols = Math.max(1, ...rows.map((r) => r.length));
      return head + rows.map((r) => `<div class="row">${r.map((x) => `<div style="width:${Math.min(25, 100 / cols)}%;padding:${v(6)} 0">${inShape(q.shape, x)}</div>`).join('')}</div>`).join('');
    }
    case 'boxes':
      return head + cells(Array(q.count).fill('<div style="width:52pt;height:34pt;border:1pt solid #111"></div>'), q.perRow);
    case 'match': {
      const side = (t, p) => `${p ? `<span style="margin-right:8pt;display:flex">${pic(p, 52, images)}</span>` : ''}<span>${esc(t)}</span>`;
      const dl = Math.round(Math.min(230, Math.max(60, Math.max(...q.pairs.map((p) => (p.left || '').replace(/\*\*/g, '').length * 6.4 + (p.leftPic ? 60 : 0))) + 10)));
      if (q.answer === 'dash' && !q.pairs.some((x) => x.leftPic || x.rightPic)) return head + q.pairs.map((p, i) => `<div class="row" style="padding:${v(5)} 0"><div style="width:24pt">${i + 1}.</div><div style="flex:1">${esc(p.left)} &nbsp;&ndash;&nbsp; ${esc(p.right)}</div></div>`).join('');
      if (q.answer === 'dash') return head + q.pairs.map((p, i) => `<div class="row mid" style="padding:${v(5)} 0"><div style="width:24pt">${i + 1}.</div><div class="row mid" style="width:${dl}pt;justify-content:flex-end">${side(p.left, p.leftPic)}</div><div style="width:30pt;text-align:center">&ndash;</div><div class="row mid" style="flex:1">${side(p.right, p.rightPic)}</div></div>`).join('');
      return head + q.pairs.map((p, i) => `<div class="row mid" style="padding:${v(5)} 0"><div style="width:24pt">${i + 1}.</div><div class="row mid" style="width:150pt">${side(p.left, p.leftPic)}</div><div style="width:50pt;text-align:center">${q.answer === 'blank' ? '(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)' : q.answer === 'dash' ? '&ndash;' : ''}</div><div class="row mid" style="flex:1">${side(p.right, p.rightPic)}</div></div>`).join('');
    }
    case 'short':
    case 'long':
      return head + '<div style="height:24pt;border-bottom:0.5pt solid #777"></div>'.repeat(q.lines);
    case 'draw':
      return `${head}<div style="height:${SPACE[q.space]}pt"></div>`;
    case 'passage':
      return `${(q.title || '').trim() ? `<div style="text-align:center;font-weight:700">${esc(q.title.trim())}</div>` : ''}<div style="text-align:justify">${multi(q.text.trim())}</div>${picture}`;
    case 'heading':
      return `<div style="font-weight:700">${multi(q.text.trim())}</div>${picture}`;
    default:
      return head;
  }
}

function header(h, images, title) {
  const gap = GAP_PT[h.spacing];
  const sizes = headerSizes(h.nameSize);
  const line = (v, size, extra = '') => `<div style="font-size:${size}pt;line-height:1.28;text-align:${h.nameAlign};${extra}">${multi(v)}</div>`;
  const logo = h.logoUri && images[h.logoUri] ? `<img src="${images[h.logoUri]}" style="width:${LOGO_PT[h.logoSize]}pt;height:${LOGO_PT[h.logoSize]}pt;object-fit:contain">` : '';
  const centered = h.logoPosition === 'center';
  const text = line(h.nameUpper ? h.name.trim().toUpperCase() : h.name.trim(), sizes.name, `font-weight:${h.nameBold ? 700 : 400}`)
    + (h.subtitle?.trim() ? line(h.subtitle.trim(), sizes.subtitle, `margin-top:${gap * 0.2}pt`) : '')
    + (h.address?.trim() ? line(h.address.trim(), sizes.small, `margin-top:${gap * 0.4}pt`) : '')
    + (h.contact?.trim() ? line(h.contact.trim(), sizes.small, `margin-top:${gap * 0.2}pt`) : '');
  let block;
  if (centered && logo) block = `<div style="text-align:center">${logo}<div style="padding-top:${gap * 0.6}pt">${text}</div></div>`;
  else {
    const mid = `<div style="flex:1;padding:0 ${logo ? gap : 0}pt">${text}</div>`;
    block = `<div class="row mid">${h.logoPosition === 'left' ? logo : ''}${mid}${h.logoPosition === 'right' ? logo : ''}</div>`;
  }
  const rule = (w) => `<div style="border-top:${w}pt solid #111"></div>`;
  const sep = h.separator === 'thin' ? rule(1) : h.separator === 'thick' ? rule(2.5) : h.separator === 'double' ? `${rule(1)}<div style="height:2.5pt"></div>${rule(1)}` : '';
  const titleHtml = title ? `<div style="padding-top:${gap}pt;text-align:center;font-size:13pt;font-weight:700">${esc(title)}</div>` : '';
  return block + titleHtml + (sep ? `<div style="padding-top:${gap * 1.2}pt">${sep}</div>` : '');
}

// Units are never split across pages. A section heading stays with its first question.
function units(paper, images) {
  const { info } = paper;
  const numbers = numberMap(paper);
  const out = [{ sec: false, html: `${header(paper.header, images, `${info.exam} – ${info.year}`)}<div style="padding-top:8pt;font-weight:700"><div class="row" style="padding-top:3pt;padding-bottom:6pt"><div style="flex:1">CLASS: ${esc(info.cls)}</div><div style="flex:2;text-align:center">${esc(info.subject)}</div><div style="flex:1;text-align:right">MARKS: ${esc(info.totalMarks)}</div></div>${info.duration ? `<div style="text-align:right">TIME: ${esc(info.duration)}</div>` : ''}</div>${info.instructions ? `<div style="padding-top:4pt">${multi(info.instructions)}</div>` : ''}` }];

  paper.sections.forEach((sec, si) => {
    const bank = sec.wordBank.trim() ? `<div style="text-align:center;padding-top:4pt">[ ${esc(words(sec.wordBank).join(' , '))} ]</div>` : '';
    const head = `<div style="padding-top:${v(14)}"><div class="row" style="font-weight:700"><div style="width:28pt">${esc(numeralOf(sec, si))}.</div><div style="flex:1">${esc(sec.title)}</div><div style="width:70pt;text-align:right">${marksLabel(sec)}</div></div>${bank}</div>`;
    const row = (q) => `<div class="row" style="padding-top:${v(GAP[q.gap])};padding-left:28pt">${typeOf(q.type).numbered ? `<div style="width:24pt">${numbers[q.id]}.</div>` : ''}<div style="flex:1;min-width:0">${body(q, images)}</div></div>`;
    const groups = questionGroups(sec).map((g) => g.map(row).join(''));
    out.push({ sec: true, html: head + (groups[0] || '') }, ...groups.slice(1).map((html) => ({ sec: false, html })));
  });
  return out;
}

const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -webkit-print-color-adjust: exact; }
body { font-family: 'Times New Roman', Times, 'Liberation Serif', Tinos, serif; font-size: 12pt; line-height: 1.4; color: #111; width: 595pt; }
svg { display: block; }
.row { display: flex; } .mid { align-items: center; } .wrap { display: flex; flex-wrap: wrap; }
.page { width: 595pt; height: 841pt; padding: 32pt 40pt; background: #fff; position: relative; overflow: hidden; page-break-after: always; }
.page:last-child { page-break-after: auto; }
.content { height: 100%; overflow: hidden; }
.num { position: absolute; bottom: 12pt; left: 0; right: 0; text-align: center; font-size: 9pt; }
`;
const doc = (body, extraCss = '', script = '') =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=794"><style>${CSS}${extraCss}</style></head><body>${body}${script}</body></html>`;

// Pictures that Word needs as PNG images: logo, uploads, built-ins and letters inside shapes.
export function pictureJobs(paper, images) {
  const jobs = {};
  const svgUrl = (p) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgOf(p).replace('<svg ', '<svg width="300" height="300" '))}`;
  const add = (ref) => {
    if (!ref || jobs[ref]) return;
    const p = builtIn(ref);
    const src = p ? svgUrl(p) : images[ref];
    if (src) jobs[ref] = { src };
  };
  add(paper.header.logoUri);
  paper.sections.forEach((s) => s.questions.forEach((q) => {
    add(q.pic);
    (q.pairs || []).forEach((x) => { add(x.leftPic); add(x.rightPic); });
    const p = q.type === 'grid' && builtIn(`b:${q.shape}`);
    if (p) q.rows.split('\n').flatMap(words).forEach((label) => { jobs[`shape:${q.shape}:${label}`] = { src: svgUrl(p), label, ty: p.ty }; });
  }));
  return jobs;
}

// The preview lays out the pages, then sends them back to the app:
// spare space on every page except the last is shared equally between that page's sections.
export function previewHtml(paper, images) {
  const source = units(paper, images).map((u) => `<div class="unit${u.sec ? ' sec' : ''}">${u.html}</div>`).join('');
  const jobs = JSON.stringify(pictureJobs(paper, images)).replace(/</g, '\\u003c');
  const script = `<script>
window.onload = function () {
  var src = document.getElementById('src'), pages = document.getElementById('pages');
  var units = [].slice.call(src.children);

  function layout(s) {
    units.forEach(function (u) { u.style.paddingTop = '0px'; src.appendChild(u); });
    pages.innerHTML = '';
    var box, tooTall = 0, where = [];
    function newPage() {
      var p = document.createElement('div'); p.className = 'page'; p.style.setProperty('--s', s);
      box = document.createElement('div'); box.className = 'content';
      p.appendChild(box); pages.appendChild(p);
    }
    newPage();
    units.forEach(function (u) {
      box.appendChild(u);
      if (box.scrollHeight > box.clientHeight + 1) {
        if (box.children.length > 1) { newPage(); box.appendChild(u); }
        if (box.scrollHeight > box.clientHeight + 1) tooTall++;
      }
      where.push({ page: pages.children.length - 1, extra: 0 });
    });
    return { s: s, count: pages.children.length, tooTall: tooTall, where: where };
  }

  var result = layout(1);

  // Spread spare space on every page except the last one.
  var PT = 96 / 72;
  [].slice.call(pages.children).slice(0, -1).forEach(function (page) {
    var box = page.firstChild, list = [].slice.call(box.children);
    var used = list.reduce(function (a, u) { return a + u.offsetHeight; }, 0);
    var first = list[0].classList.contains('sec') ? 1 : 2; // the first section stays just under the header
    var targets = list.slice(first).filter(function (u) { return u.classList.contains('sec'); });
    if (!targets.length) targets = list.slice(1);
    if (!targets.length) return;
    var extra = Math.max(0, Math.min((box.clientHeight - used - 4) / targets.length, 32 * PT));
    targets.forEach(function (u) {
      u.style.paddingTop = extra + 'px';
      result.where[units.indexOf(u)].extra = extra / PT;
    });
  });

  var all = pages.children;
  if (all.length > 1) for (var n = 0; n < all.length; n++) {
    var num = document.createElement('div'); num.className = 'num'; num.textContent = (n + 1) + ' / ' + all.length; all[n].appendChild(num);
  }
  src.remove();

  var jobs = ${jobs}, png = {};
  Promise.all(Object.keys(jobs).map(function (key) {
    return new Promise(function (done) {
      var job = jobs[key], img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = c.height = 300;
        var g = c.getContext('2d'), k = Math.min(300 / img.width, 300 / img.height);
        g.drawImage(img, (300 - img.width * k) / 2, (300 - img.height * k) / 2, img.width * k, img.height * k);
        if (job.label) { g.fillStyle = '#111'; g.font = '75px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(job.label, 150, job.ty * 3); }
        png[key] = c.toDataURL('image/png'); done();
      };
      img.onerror = function () { done(); };
      img.src = job.src;
    });
  })).then(function () {
    var msg = JSON.stringify({ html: pages.innerHTML, pages: all.length, tooTall: result.tooTall, s: result.s, where: result.where, png: png });
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(msg);
  });
};
</script>`;
  return doc(`<div id="pages"></div><div id="src" style="width:515pt">${source}</div>`, 'body{background:#555} #pages .page{margin-bottom:12pt}', script);
}

export const printHtml = (pagesHtml) => doc(pagesHtml);