import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system';
import JSZip from 'jszip';
import { uid } from './PaperModel';
import { previewHtml, printHtml } from './PdfHtml';
import { buildDocx } from './Docx';

// Makes a Word or PDF file straight from a saved paper, without opening the preview
// screen. The pages are laid out by a tiny invisible web view (the same layout as the
// preview), so the file is identical to one exported from the editor.
//
//   const { host, makeFile, makeZip } = usePaperExporter();
//   ...render {host} once anywhere in the screen...
//   const uri = await makeFile(paper, 'word' | 'pdf');
//   const zipUri = await makeZip(papers, 'word' | 'pdf', 'Half Yearly', (done, total) => {});

const MIME = {
  word: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};
export const mimeOf = (kind) => MIME[kind];

async function loadImages(paper) {
  const uris = new Set([paper.header?.logoUri]);
  paper.sections.forEach((s) => s.questions.forEach((q) => {
    uris.add(q.pic);
    (q.pairs || []).forEach((p) => { uris.add(p.leftPic); uris.add(p.rightPic); });
  }));
  const images = {};
  for (const uri of uris) {
    if (!uri || uri.startsWith('b:')) continue;
    try {
      const data = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      images[uri] = `data:${/\.png$/i.test(uri) ? 'image/png' : 'image/jpeg'};base64,${data}`;
    } catch {}
  }
  return images;
}

const baseName = (paper) => {
  const { info } = paper;
  const name = `${info.cls} ${info.subject} ${info.exam} ${info.year}`.replace(/[^A-Za-z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
  return name || 'Question paper';
};

export function usePaperExporter() {
  const [job, setJob] = useState(null);
  const chain = useRef(Promise.resolve());

  // Lays the paper out in the hidden web view; resolves with { html, png, s, ... }.
  const layoutOf = useCallback(async (paper) => {
    const images = await loadImages(paper);
    const html = previewHtml(paper, images);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { setJob(null); reject(new Error('The paper took too long to prepare.')); }, 60000);
      setJob({
        key: uid(),
        html,
        done: (result) => { clearTimeout(timer); setJob(null); resolve(result); },
      });
    });
  }, []);

  const build = useCallback(async (paper, kind, used) => {
    const layout = await layoutOf(paper);
    let name = baseName(paper);
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${baseName(paper)} (${n})`;
    used.add(name.toLowerCase());
    const to = `${FileSystem.cacheDirectory}${name}.${kind === 'word' ? 'docx' : 'pdf'}`;
    if (kind === 'word') {
      const zip = await buildDocx(paper, layout);
      const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
      await FileSystem.writeAsStringAsync(to, base64, { encoding: FileSystem.EncodingType.Base64 });
    } else {
      const { uri } = await Print.printToFileAsync({ html: printHtml(layout.html), width: 595, height: 842 });
      await FileSystem.deleteAsync(to, { idempotent: true });
      await FileSystem.moveAsync({ from: uri, to });
    }
    return { uri: to, name: `${name}.${kind === 'word' ? 'docx' : 'pdf'}` };
  }, [layoutOf]);

  // One at a time: the hidden web view can only lay out one paper at once.
  const queue = (fn) => {
    const run = chain.current.then(fn, fn);
    chain.current = run.catch(() => {});
    return run;
  };

  const makeFile = useCallback((paper, kind) => queue(async () => (await build(paper, kind, new Set())).uri), [build]);

  const makeZip = useCallback((papers, kind, zipName, onProgress) => queue(async () => {
    const zip = new JSZip();
    const used = new Set();
    for (let i = 0; i < papers.length; i++) {
      onProgress?.(i, papers.length);
      const file = await build(papers[i], kind, used);
      zip.file(file.name, await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 }), { base64: true });
      FileSystem.deleteAsync(file.uri, { idempotent: true }).catch(() => {});
    }
    onProgress?.(papers.length, papers.length);
    const safe = String(zipName || 'Question papers').replace(/[^A-Za-z0-9 -]/g, '').replace(/\s+/g, ' ').trim() || 'Question papers';
    const to = `${FileSystem.cacheDirectory}${safe}.zip`;
    await FileSystem.writeAsStringAsync(to, await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' }), { encoding: FileSystem.EncodingType.Base64 });
    return to;
  }), [build]);

  const host = job ? (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width: 300, height: 300, opacity: 0.01, zIndex: -1 }}>
      <WebView
        key={job.key}
        originWhitelist={['*']}
        source={{ html: job.html }}
        onMessage={(e) => { try { job.done(JSON.parse(e.nativeEvent.data)); } catch {} }}
        textZoom={100}
      />
    </View>
  ) : null;

  return { host, makeFile, makeZip };
}