// Builds an editable Word file from the same paper model. No React Native imports.
// `layout` comes from the A4 preview: spacing scale, page of each block and spare space.
import JSZip from 'jszip';
import { typeOf, words, isBlank, numeralOf, marksLabel, numberMap, questionGroups, picLeft } from './PaperModel';
import { builtIn } from './Pictures';
import { LOGO_PT, GAP_PT, headerSizes } from './SchoolStore';

const SPACE = { s: 90, m: 160, l: 260 };
const GAP = { small: 3, normal: 8, large: 18 };
const PIC = { s: 50, m: 80, l: 130 };
const BLANK = '__________';
// A small empty box: a bordered run of spaces, so it stays editable in Word.
const BOXRUN = '<w:r><w:rPr><w:bdr w:val="single" w:sz="8" w:space="0" w:color="111111"/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0</w:t></w:r>';
const WIDTH = 515; // text width in points
const tw = (pt) => Math.round(pt * 20);
const esc = (t) => String(t ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function run(text, { size = 12, bold } = {}) {
  // **word** is written as a separate bold run, so it stays editable in Word.
  const piece = (str, b) => {
    const body = String(str).split('\n').map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`).join('<w:br/>');
    return `<w:r><w:rPr>${b ? '<w:b/>' : ''}<w:sz w:val="${Math.round(size * 2)}"/></w:rPr>${body}</w:r>`;
  };
  const parts = String(text).split(/\*\*([\s\S]+?)\*\*/);
  const out = parts.map((p, i) => (p === '' ? '' : piece(p, bold || i % 2 === 1))).join('');
  return out || piece('', bold);
}

function para(content, { align, before = 0, after = 0, border, keep = true, newPage, exact } = {}) {
  const spacing = `<w:spacing w:before="${tw(before)}" w:after="${tw(after)}"${exact !== undefined ? ` w:line="${Math.max(20, tw(exact))}" w:lineRule="exact"` : ''}/>`;
  return `<w:p><w:pPr>${keep ? '<w:keepLines/>' : ''}${newPage ? '<w:pageBreakBefore/>' : ''}${border ? `<w:pBdr><w:bottom ${border} w:space="1" w:color="111111"/></w:pBdr>` : ''}${spacing}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${content}</w:p>`;
}
const text = (t, o = {}) => para(run(t, o), o);
const space = (pt, o = {}) => para('', { ...o, exact: pt });

// Borderless table used for columns. rows: [[cellXml, ...], ...]
function table(widths, rows, { indent = 0, pad = 0, boxed, valign = 'center' } = {}) {
  const none = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((e) => `<w:${e} w:val="nil"/>`).join('');
  const line = (e) => `<w:${e} w:val="single" w:sz="8" w:color="111111"/>`;
  const grid = widths.map((w) => `<w:gridCol w:w="${tw(w)}"/>`).join('');
  const trs = rows.map((cells) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${widths.map((w, i) => {
    const c = cells[i] || '';
    const border = boxed && boxed(c, i) ? `<w:tcBorders>${['top', 'left', 'bottom', 'right'].map(line).join('')}</w:tcBorders>` : '';
    return `<w:tc><w:tcPr><w:tcW w:w="${tw(w)}" w:type="dxa"/>${border}<w:tcMar><w:top w:w="${tw(pad)}" w:type="dxa"/><w:bottom w:w="${tw(pad)}" w:type="dxa"/></w:tcMar><w:vAlign w:val="${valign}"/></w:tcPr>${c || para('')}</w:tc>`;
  }).join('')}</w:tr>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${tw(widths.reduce((a, b) => a + b, 0))}" w:type="dxa"/><w:tblInd w:w="${tw(indent)}" w:type="dxa"/><w:tblBorders>${none}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${trs}</w:tbl>`;
}

// Writing lines: one 24pt table row per line, with only a bottom border.
function ruled(count, w) {
  const row = `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(24)}" w:hRule="exact"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${tw(w)}" w:type="dxa"/><w:tcBorders><w:bottom w:val="single" w:sz="4" w:color="777777"/></w:tcBorders></w:tcPr>${para('')}</w:tc></w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${tw(w)}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${tw(w)}"/></w:tblGrid>${row.repeat(count)}</w:tbl>${space(1)}`;
}

export async function buildDocx(paper, layout) {
  const zip = new JSZip();
  const media = {}; // key -> relationship id
  let drawing = 0;

  const image = (key, size) => {
    const data = layout.png[key];
    if (!data) return '';
    if (!media[key]) {
      media[key] = `rImg${Object.keys(media).length + 1}`;
      zip.file(`word/media/${media[key]}.png`, data.split(',')[1], { base64: true });
    }
    const id = ++drawing;
    const emu = Math.round(size * 12700);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emu}" cy="${emu}"/><wp:docPr id="${id}" name="Picture ${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${media[key]}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu}" cy="${emu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };

  const k = layout.s;
  const numbers = numberMap(paper);

  // Returns the blocks of one question inside a column `w` points wide.
  function body(q, w) {
    if (!picLeft(q)) return bodyInner(q, w);
    const pw = PIC[q.picSize || 'm'] + 12;
    return table([pw, w - pw], [[para(image(q.pic, PIC[q.picSize || 'm'])), bodyInner({ ...q, pic: null }, w - pw) + space(1)]], { valign: 'center' });
  }

  function bodyInner(q, w) {
    const picture = q.pic ? para(image(q.pic, PIC[q.picSize || 'm']), { before: 4, after: 4 }) : '';
    const head = (q.text.trim() ? text(q.text.trim()) : '') + picture;
    const cols = (list, n, opt) => {
      const rows = [];
      for (let i = 0; i < list.length; i += n) rows.push(list.slice(i, i + n));
      return table(Array(n).fill(w / n), rows, opt);
    };
    switch (q.type) {
      case 'mcq': {
        const opts = q.options.filter((o) => o.trim()).map((o, i) => text(`${String.fromCharCode(65 + i)}) ${o}`));
        return head + (q.layout === 'row' ? cols(opts, 4) : opts.join(''));
      }
      case 'fill':
        return text(q.text.replace(/_+/g, BLANK)) + picture;
      case 'missing':
        return head + text(q.word.split('').map((c, i) => (q.hidden.includes(i) ? '__' : c)).join('  '));
      case 'series': {
        const list = words(q.items);
        const n = list.length <= 12 ? Math.max(8, list.length) : 10;
        return head + cols(list.map((x) => (isBlank(x) ? (q.boxed ? para(BOXRUN) : text('_____', { size: 13 })) : text(x, { size: 13 }))), n, { pad: 5 * k });
      }
      case 'jumbled':
      case 'wordline':
        return table([110, 24, w - 134], [[text(q.text), text('–'), text(BLANK + BLANK)]]) + picture;
      case 'odd': {
        const list = q.words.filter((x) => x.trim());
        return head + table(Array(list.length).fill(w / list.length), [list.map((x) => text(x))]);
      }
      case 'grid': {
        const rows = q.rows.split('\n').map(words).filter((r) => r.length);
        const n = Math.max(1, ...rows.map((r) => r.length));
        const cw = Math.min(w / 4, w / n);
        const shaped = builtIn(`b:${q.shape}`);
        return head + table(Array(n).fill(cw), rows.map((r) => r.map((x) => (shaped ? para(image(`shape:${q.shape}:${x}`, 56)) : text(x, { size: 14 })))), { pad: 6 * k });
      }
      case 'boxes': {
        // narrow empty columns between boxes keep the borders apart
        const n = q.perRow;
        const gap = w / n - 52;
        const widths = Array.from({ length: n }, () => [52, gap]).flat();
        let out = head;
        for (let i = 0; i < q.count; i += n) {
          const here = Math.min(n, q.count - i);
          const cells = Array.from({ length: here }, () => [space(30), '']).flat();
          out += space(5 * k) + table(widths, [cells], { pad: 2, boxed: (c, j) => j % 2 === 0 && j < here * 2 }) + space(5 * k);
        }
        return out;
      }
      case 'match': {
        const side = (t, p) => para((p ? image(p, 52) + run('  ') : '') + run(t));
        if (q.answer === 'dash' && !q.pairs.some((x) => x.leftPic || x.rightPic)) {
          return head + table([24, w - 24], q.pairs.map((p, i) => [text(`${i + 1}.`), text(`${p.left} \u00A0–\u00A0 ${p.right}`)]), { pad: 5 * k });
        }
        if (q.answer === 'dash') {
          const half = Math.round(Math.min(230, Math.max(60, Math.max(...q.pairs.map((p) => (p.left || '').replace(/\*\*/g, '').length * 6.4 + (p.leftPic ? 60 : 0))) + 10)));
          const sideR = (t, p) => para((p ? image(p, 52) + run('  ') : '') + run(t), { align: 'right' });
          return head + table([24, half, 30, w - 24 - 30 - half], q.pairs.map((p, i) => [text(`${i + 1}.`), sideR(p.left, p.leftPic), text('–', { align: 'center' }), side(p.right, p.rightPic)]), { pad: 5 * k });
        }
        return head + table([24, 150, 50, w - 224], q.pairs.map((p, i) => [text(`${i + 1}.`), side(p.left, p.leftPic), q.answer === 'blank' ? text('(      )', { align: 'center' }) : q.answer === 'dash' ? text('–', { align: 'center' }) : '', side(p.right, p.rightPic)]), { pad: 5 * k });
      }
      case 'short':
      case 'long':
        return head + (q.lines ? ruled(q.lines, w) : '');
      case 'draw':
        return head + space(SPACE[q.space]);
      case 'passage':
        return ((q.title || '').trim() ? text(q.title.trim(), { bold: true, align: 'center' }) : '') + q.text.trim().split(/\n+/).map((ln) => text(ln.trim(), { align: 'both' })).join('') + picture;
      case 'heading':
        return text(q.text.trim(), { bold: true }) + picture;
      default:
        return head;
    }
  }

  function header() {
    const h = paper.header;
    const gap = GAP_PT[h.spacing];
    const sizes = headerSizes(h.nameSize);
    const align = h.nameAlign;
    const name = h.nameUpper ? h.name.trim().toUpperCase() : h.name.trim();
    const lines = text(name, { size: sizes.name, bold: h.nameBold, align })
      + (h.subtitle?.trim() ? text(h.subtitle.trim(), { size: sizes.subtitle, align }) : '')
      + (h.address?.trim() ? text(h.address.trim(), { size: sizes.small, align }) : '')
      + (h.contact?.trim() ? text(h.contact.trim(), { size: sizes.small, align }) : '');
    const size = LOGO_PT[h.logoSize];
    const logo = h.logoUri && layout.png[h.logoUri] ? image(h.logoUri, size) : '';
    let out;
    if (!logo) out = lines;
    else if (h.logoPosition === 'center') out = para(logo, { align: 'center' }) + lines;
    else {
      const left = h.logoPosition === 'left';
      const cells = [para(logo), lines];
      const widths = [size + gap, WIDTH - size - gap];
      out = table(left ? widths : [...widths].reverse(), [left ? cells : [...cells].reverse()]);
    }
    const borders = { thin: 'w:val="single" w:sz="8"', thick: 'w:val="single" w:sz="20"', double: 'w:val="double" w:sz="8"' };
    const { info } = paper;
    out += space(gap) + text(`${info.exam} – ${info.year}`, { size: 13, bold: true, align: 'center' });
    if (borders[h.separator]) out += para('', { border: borders[h.separator], exact: gap * 1.2 + 2 });
    out += space(8);
    const b = { bold: true };
    out += table([WIDTH / 4, WIDTH / 2, WIDTH / 4], [[text(`CLASS: ${info.cls}`, b), text(info.subject, { ...b, align: 'center' }), text(`MARKS: ${info.totalMarks}`, { ...b, align: 'right' })]]);
    if (info.duration) out += text(`TIME: ${info.duration}`, { ...b, align: 'right' });
    if (info.instructions) out += text(info.instructions, { before: 4 });
    out += space(6);
    return out;
  }

  const question = (q) => {
    const numbered = typeOf(q.type).numbered;
    const w = WIDTH - 28 - (numbered ? 24 : 0);
    // numbered questions: number column + content column
    return numbered
      ? table([24, w], [[text(`${numbers[q.id]}.`), body(q, w) + space(1)]], { indent: 28, valign: 'top' })
      : indentBlocks(body(q, w));
  };
  // unnumbered content sits in a one-cell table so that it starts where numbers start
  const indentBlocks = (xml) => table([WIDTH - 28], [[xml + space(1)]], { indent: 28 });

  // Same block order as the preview, so page breaks and spacing line up.
  const blocks = [{ before: 0, xml: header() }];
  paper.sections.forEach((sec, si) => {
    let head = table([28, WIDTH - 98, 70], [[text(`${numeralOf(sec, si)}.`, { bold: true }), text(sec.title, { bold: true }), text(marksLabel(sec), { bold: true, align: 'right' })]]);
    if (sec.wordBank.trim()) head += text(`[ ${words(sec.wordBank).join(' , ')} ]`, { align: 'center', before: 4 });
    // same grouping as the preview, so each block lines up with its page
    const groups = questionGroups(sec);
    const xmls = groups.map((g) => g.map((q, i) => (i ? space(GAP[q.gap] * k) : '') + question(q)).join(''));
    blocks.push({ before: 14 * k, xml: head + (groups[0] ? space(GAP[groups[0][0].gap] * k) + xmls[0] : '') });
    groups.slice(1).forEach((g, i) => blocks.push({ before: GAP[g[0].gap] * k, xml: xmls[i + 1] }));
  });

  let body_ = '';
  blocks.forEach((b, i) => {
    const at = layout.where[i] || { page: 0, extra: 0 };
    const newPage = i > 0 && at.page !== layout.where[i - 1].page;
    if (i > 0) body_ += space((newPage ? 0 : at.extra * 0.95) + b.before, { newPage });
    body_ += b.xml;
  });

  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const xml = (s) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`;
  const multi = layout.pages > 1;
  const field = (name) => `<w:fldSimple w:instr=" ${name} ">${run('1', { size: 9 })}</w:fldSimple>`;

  zip.file('[Content_Types].xml', xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`));
  zip.file('_rels/.rels', xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`));
  zip.file('word/styles.xml', xml(`<w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:color w:val="111111"/><w:sz w:val="24"/><w:lang w:val="en-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`));
  zip.file('word/footer1.xml', xml(`<w:ftr ${ns}>${para(multi ? field('PAGE') + run(' / ', { size: 9 }) + field('NUMPAGES') : '', { align: 'center' })}</w:ftr>`));
  zip.file('word/document.xml', xml(`<w:document ${ns}><w:body>${body_}${space(1)}<w:sectPr><w:footerReference w:type="default" r:id="rFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="640" w:right="800" w:bottom="520" w:left="800" w:header="200" w:footer="200" w:gutter="0"/></w:sectPr></w:body></w:document>`));
  zip.file('word/_rels/document.xml.rels', xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rFooter" Type="${rel}/footer" Target="footer1.xml"/>${Object.values(media).map((id) => `<Relationship Id="${id}" Type="${rel}/image" Target="media/${id}.png"/>`).join('')}</Relationships>`));
  return zip;
}