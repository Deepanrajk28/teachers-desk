import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Link } from '../papers/FormBits';
import PaperPreview from '../papers/PaperPreview';
import SectionSheet from '../papers/SectionSheet';
import QuestionSheet from '../papers/QuestionSheet';
import ScanViewer from '../papers/ScanViewer';
import ScanSection from '../papers/ScanSection';
import { retuneMarks } from '../papers/ParsePaper';
import { newSection, paperTotal, move, copyQuestion, roman } from '../papers/PaperModel';
import { loadPaper, savePaper, snapshotHeader } from '../papers/PaperStore';
import { loadSchool, removeFile } from '../papers/SchoolStore';

export default function PaperEditor({ id, onBack, onDetails, onExport }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [paper, setPaper] = useState(null);
  const [sheet, setSheet] = useState(null); // {kind:'section'|'question', sid, qid}
  const [saved, setSaved] = useState(true);
  const [viewer, setViewer] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    loadPaper(id)
      .then((p) => (p ? setPaper(p) : onBack()))
      .catch(() => { Alert.alert('Could not open this paper'); onBack(); });
  }, [id]);

  if (!paper) return <View style={{ flex: 1 }} />;

  // Every change is saved immediately.
  const commit = (next) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setPaper(stamped);
    savePaper(stamped).then(() => setSaved(true)).catch(() => setSaved(false));
  };
  const setSections = (sections) => commit({ ...paper, sections });
  const updateSection = (sid, fn) => setSections(paper.sections.map((s) => (s.id === sid ? fn(s) : s)));
  const close = () => setSheet(null);

  const addQuestion = (sid) => {
    const target = sid || paper.sections[paper.sections.length - 1]?.id;
    if (!target) {
      return Alert.alert('Add a section first', 'Every question belongs to a section.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Add section', onPress: () => setSheet({ kind: 'section' }) }]);
    }
    setSheet({ kind: 'question', sid: target });
  };

  const confirm = (title, action) => Alert.alert(title, 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { action(); close(); } }]);

  const refreshHeader = () =>
    Alert.alert('School header', 'Replace this paper’s header with your latest school header?', [
      { text: 'Keep as it is', style: 'cancel' },
      { text: 'Update', onPress: async () => {
        const header = await snapshotHeader(await loadSchool());
        const old = paper.header.logoUri;
        commit({ ...paper, header });
        await removeFile(old);
      } },
    ]);

  const total = paperTotal(paper);
  const match = total === paper.info.totalMarks;

  const si = paper.sections.findIndex((s) => s.id === sheet?.sid);
  const sec = paper.sections[si];
  const qi = sec ? sec.questions.findIndex((q) => q.id === sheet.qid) : -1;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16 }}>
        <View style={s.row}>
          <Link label="‹ Papers" onPress={onBack} />
          <Text style={s.saved}>{saved ? 'Saved' : 'Not saved. Free up phone storage.'}</Text>
          <Link label="Details" onPress={() => onDetails(paper)} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={[s.marks, !match && s.warn, { flex: 1 }]}>
          <Text style={s.marksT}>
            Marks {total} of {paper.info.totalMarks}
            {match ? ' ✓' : total < paper.info.totalMarks ? ` · ${+(paper.info.totalMarks - total).toFixed(2)} short` : ` · ${+(total - paper.info.totalMarks).toFixed(2)} extra`}
          </Text>
        </View>
        <Button label="Preview PDF" onPress={() => (saved ? onExport() : Alert.alert('Paper is not saved', 'Free up phone storage first.'))} style={{ height: 40, paddingHorizontal: 14 }} />
        </View>
      </View>

      {!!paper.scanPages?.length && paper.scanOpen && (
        <View style={s.scan}>
          <Text style={s.scanT}>Made from your photos. Compare each section with the pages and fix mistakes.{paper.scanNotes?.length ? ` ${paper.scanNotes.length} thing(s) to check.` : ''}</Text>
          <View style={{ flexDirection: 'row', gap: 22 }}>
            <Link label="View photos" onPress={() => setViewer(true)} />
            <Link label="Done checking" onPress={() => commit({ ...paper, scanOpen: false })} />
          </View>
        </View>
      )}
      {!!paper.scanPages?.length && !paper.scanOpen && (
        <View style={{ paddingHorizontal: 16 }}><Link label="View original photos" onPress={() => setViewer(true)} /></View>
      )}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, paddingBottom: 30 }}>
        <PaperPreview
          paper={paper}
          width={width - 24}
          onHeader={refreshHeader}
          onSection={(sid) => setSheet({ kind: 'section', sid })}
          onQuestion={(sid, qid) => setSheet({ kind: 'question', sid, qid })}
          onAdd={addQuestion}
        />
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button label="Add section" onPress={() => setSheet({ kind: 'section' })} style={{ flex: 1 }} />
        <Button label="Add question" variant="saffron" onPress={() => addQuestion()} style={{ flex: 1 }} />
        <Button label="Scan" onPress={() => setScanning(true)} style={{ flex: 0.6 }} />
      </View>

      {sheet?.kind === 'section' && (
        <SectionSheet
          section={sec || newSection()}
          isNew={!sec}
          autoNumeral={roman((sec ? si : paper.sections.length) + 1)}
          onClose={close}
          onSave={(next) => { setSections(sec ? paper.sections.map((x) => (x.id === next.id ? next : x)) : [...paper.sections, next]); close(); }}
          onMove={(d) => { setSections(move(paper.sections, si, d)); close(); }}
          onDelete={() => confirm('Delete section and its questions?', () => setSections(paper.sections.filter((x) => x.id !== sec.id)))}
        />
      )}

      {sheet?.kind === 'question' && sec && (
        <QuestionSheet
          question={qi >= 0 ? sec.questions[qi] : null}
          firstQuestion={sec.questions.find((x) => x.type !== 'passage' && x.type !== 'heading')}
          sectionFixed={sec.marksMode === 'fixed'}
          scanPages={paper.scanPages}
          onClose={close}
          onSave={(saved) => { const list = Array.isArray(saved) ? saved : [saved]; updateSection(sec.id, (x) => ({ ...x, questions: qi >= 0 ? x.questions.map((y) => (y.id === list[0].id ? list[0] : y)) : [...x.questions, ...list] })); close(); }}
          onMove={(d) => { updateSection(sec.id, (x) => ({ ...x, questions: move(x.questions, qi, d) })); close(); }}
          onDuplicate={() => { updateSection(sec.id, (x) => ({ ...x, questions: [...x.questions.slice(0, qi + 1), copyQuestion(x.questions[qi]), ...x.questions.slice(qi + 1)] })); close(); }}
          onDelete={() => confirm('Delete this question?', () => updateSection(sec.id, (x) => ({ ...x, questions: x.questions.filter((_, i) => i !== qi) })))}
        />
      )}
      {scanning && (
        <ScanSection
          pages={paper.scanPages || []}
          sections={paper.sections}
          onClose={() => setScanning(false)}
          onAdd={(secs, added, cont) => {
            let list = paper.sections;
            if (cont) {
              list = list.map((x) => {
                if (x.id !== cont.sectionId) return x;
                const qs = [...x.questions];
                const add = [...cont.questions];
                const last = qs[qs.length - 1];
                if (last?.type === 'match' && add[0]?.type === 'match') { qs[qs.length - 1] = { ...last, pairs: [...last.pairs, ...add[0].pairs] }; add.shift(); }
                return retuneMarks({ ...x, questions: [...qs, ...add] });
              });
            }
            commit({ ...paper, sections: [...list, ...secs], scanPages: [...(paper.scanPages || []), ...added], scanOpen: paper.scanOpen });
            setScanning(false);
          }}
        />
      )}
      {viewer && <ScanViewer pages={paper.scanPages || []} notes={paper.scanNotes} onClose={() => setViewer(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saved: { fontFamily: F.sans, fontSize: 13, color: C.muted },
  marks: { borderRadius: 14, padding: 10, backgroundColor: C.emeraldSoft, alignItems: 'center' },
  warn: { backgroundColor: 'rgba(230,170,60,0.28)' },
  scan: { marginHorizontal: 12, marginTop: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)', backgroundColor: C.emeraldSoft },
  scanT: { fontFamily: F.sans, fontSize: 13, color: C.text, lineHeight: 19 },
  marksT: { fontFamily: F.sansBold, fontSize: 14, color: C.text },
  bar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(8,22,15,0.95)', borderTopWidth: 1, borderTopColor: C.line },
});