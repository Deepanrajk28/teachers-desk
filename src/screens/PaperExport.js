import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Link } from '../papers/FormBits';
import { loadPaper } from '../papers/PaperStore';
import { paperTotal } from '../papers/PaperModel';
import { previewHtml, printHtml } from '../papers/PdfHtml';
import { buildDocx } from '../papers/Docx';

// Reads the logo and uploaded pictures so they can be embedded in the PDF.
async function loadImages(paper) {
  const uris = new Set([paper.header.logoUri]);
  paper.sections.forEach((s) => s.questions.forEach((q) => {
    uris.add(q.pic);
    (q.pairs || []).forEach((p) => { uris.add(p.leftPic); uris.add(p.rightPic); });
  }));
  const images = {};
  let missing = 0;
  for (const uri of uris) {
    if (!uri || uri.startsWith('b:')) continue;
    try {
      const data = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      const mime = /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
      images[uri] = `data:${mime};base64,${data}`;
    } catch {
      missing++;
    }
  }
  return { images, missing };
}

export default function PaperExport({ id, onBack }) {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(null); // { paper, html }
  const [result, setResult] = useState(null); // { html, pages, tooTall }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const paper = await loadPaper(id);
      const { images, missing } = await loadImages(paper);
      setData({ paper, html: previewHtml(paper, images) });
      if (missing) Alert.alert('Some pictures are missing', `${missing} picture(s) could not be read. Add them again in the editor.`);
    })().catch(() => { Alert.alert('Could not open the preview'); onBack(); });
  }, [id]);

  const fileFor = (ext) => {
    const { info } = data.paper;
    const name = `${info.cls} ${info.subject} ${info.exam} ${info.year}`.replace(/[^A-Za-z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
    return `${FileSystem.cacheDirectory}${name || 'Question paper'}.${ext}`;
  };

  const makeWord = async () => {
    const zip = await buildDocx(data.paper, result);
    const to = fileFor('docx');
    const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
    await FileSystem.writeAsStringAsync(to, base64, { encoding: FileSystem.EncodingType.Base64 });
    return to;
  };

  const makePdf = async () => {
    const { uri } = await Print.printToFileAsync({ html: printHtml(result.html), width: 595, height: 842 });
    const to = fileFor('pdf');
    await FileSystem.deleteAsync(to, { idempotent: true });
    await FileSystem.moveAsync({ from: uri, to });
    return to;
  };

  const run = async (action) => {
    const total = paperTotal(data.paper);
    const go = async () => {
      setBusy(true);
      try {
        if (action === 'print') await Print.printAsync({ html: printHtml(result.html) });
        else if (action === 'word') await Sharing.shareAsync(await makeWord(), { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: 'Save or share Word file' });
        else await Sharing.shareAsync(await makePdf(), { mimeType: 'application/pdf', dialogTitle: 'Save or share PDF' });
      } catch (e) {
        if (!/cancel|did not complete/i.test(e.message || '')) Alert.alert('Could not create the file', String(e.message || e));
      }
      setBusy(false);
    };
    if (total === data.paper.info.totalMarks) return go();
    Alert.alert('Marks do not match', `Questions add up to ${total}, but the paper says ${data.paper.info.totalMarks}.`, [
      { text: 'Go back', style: 'cancel' }, { text: 'Continue anyway', onPress: go },
    ]);
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top + 6 }}>
      <View style={s.top}>
        <Link label="‹ Editor" onPress={onBack} />
        <Text style={s.count}>{result ? `${result.pages} A4 page${result.pages > 1 ? 's' : ''}` : 'Preparing…'}</Text>
        <View style={{ width: 60 }} />
      </View>
      {!!result?.tooTall && <Text style={s.warn}>One question is longer than a page and is cut off. Reduce its lines or split it.</Text>}
      {data ? (
        <WebView originWhitelist={['*']} source={{ html: data.html }} onMessage={(e) => setResult(JSON.parse(e.nativeEvent.data))} textZoom={100} scalesPageToFit setBuiltInZoomControls setDisplayZoomControls={false} style={{ flex: 1, backgroundColor: '#555' }} />
      ) : (
        <ActivityIndicator color={C.emerald} size="large" style={{ flex: 1 }} />
      )}
      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button label="Print" disabled={!result || busy} onPress={() => run('print')} style={{ flex: 1 }} />
        <Button label="Word" disabled={!result || busy} onPress={() => run('word')} style={{ flex: 1 }} />
        <Button label={busy ? 'Wait…' : 'PDF'} variant="saffron" disabled={!result || busy} onPress={() => run('share')} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 4 },
  count: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  warn: { fontFamily: F.sans, fontSize: 13, color: '#F0B95A', paddingHorizontal: 16, paddingBottom: 8 },
  bar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(8,22,15,0.95)' },
});