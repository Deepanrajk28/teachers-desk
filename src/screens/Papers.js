import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Alert, Modal, ActivityIndicator } from 'react-native';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '../icons';
import { C, F } from '../theme';
import { GlassBg } from '../ui';
import HeaderPreview from '../papers/HeaderPreview';
import { Link, Input } from '../papers/FormBits';
import { loadSchool, hasSchool } from '../papers/SchoolStore';
import {
  listPapers, deletePaper, duplicatePaper, savePaper, snapshotHeader,
  listFolders, createFolder, updateFolder, deleteFolder, movePapers, setPendingFolder, clearPendingFolder,
} from '../papers/PaperStore';
import { sharePaper, pickPaperFile, savePicked } from '../papers/PaperShare';
import { pickWordPaper } from '../papers/DocxImport';
import { paperTotal } from '../papers/PaperModel';
import { usePaperExporter, mimeOf } from '../papers/ExportHost';
import { MenuSheet, FolderFormSheet, MoveSheet } from '../papers/FolderSheets';

const academicYearNow = () => {
  const d = new Date();
  const y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}–${y + 1}`;
};

// A small drawn folder (no emoji, so it matches the sage colours).
function FolderGlyph() {
  return (
    <View style={{ width: 44, height: 36, marginBottom: 12 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 20, height: 10, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: C.emerald2, opacity: 0.9 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 8, backgroundColor: C.emerald, opacity: 0.85 }} />
    </View>
  );
}

const titleOf = (p) => `${p.info.cls} · ${p.info.subject}`;
const subOf = (p) => `${p.info.exam} · ${p.info.year} · ${paperTotal(p)}/${p.info.totalMarks} marks`;

export default function Papers({ onSchool, onNew, onScan, onOpen }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [school, setSchool] = useState(undefined);
  const [papers, setPapers] = useState([]);
  const [folders, setFolders] = useState([]);
  const [openId, setOpenId] = useState(null); // folder that is open, or null for the main list
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null); // Set of paper ids while selecting
  const [sheet, setSheet] = useState(null); // the sheet on screen
  const [busy, setBusy] = useState('');
  const [showHeader, setShowHeader] = useState(false);
  const { host, makeFile, makeZip } = usePaperExporter();

  const refresh = useCallback(async () => {
    const [p, f] = await Promise.all([listPapers().catch(() => []), listFolders()]);
    setPapers(p);
    setFolders(f);
  }, []);

  useEffect(() => {
    clearPendingFolder(); // coming back here ends any "new paper here"
    loadSchool().then(setSchool);
    refresh();
  }, [refresh]);

  const ready = school && hasSchool(school);
  const folder = folders.find((f) => f.id === openId) || null;
  // A folder that was deleted while open: fall back to the main list.
  useEffect(() => { if (openId && folders.length && !folder) setOpenId(null); }, [openId, folders, folder]);

  const counts = useMemo(() => {
    const c = {};
    papers.forEach((p) => { if (p.folderId) c[p.folderId] = (c[p.folderId] || 0) + 1; });
    return c;
  }, [papers]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const hay = (p) => `${p.info.cls} ${p.info.subject} ${p.info.exam} ${p.info.year}`.toLowerCase();
    if (q) return papers.filter((p) => hay(p).includes(q)); // search looks everywhere
    if (folder) return papers.filter((p) => p.folderId === folder.id);
    return papers.filter((p) => !p.folderId || !folders.some((f) => f.id === p.folderId));
  }, [papers, folders, folder, q]);

  const folderName = (p) => folders.find((f) => f.id === p.folderId)?.name;

  // Closing a sheet and then showing an Alert at the same moment is unreliable, so wait a moment.
  const later = (fn) => { setSheet(null); setTimeout(fn, 320); };
  const fail = (e, what) => {
    if (/cancel|did not complete/i.test(e?.message || '')) return;
    Alert.alert(what, String(e?.message || e));
  };

  /* ---------- creating ---------- */
  const create = (kind) => {
    if (folder) setPendingFolder(folder.id); else clearPendingFolder();
    (kind === 'scan' ? onScan : onNew)();
  };

  /* ---------- importing: one button, then the type ---------- */
  const importWord = async () => {
    try {
      const out = await pickWordPaper(async () => snapshotHeader(school));
      if (!out) return;
      out.paper.folderId = folder?.id || null;
      await savePaper(out.paper);
      refresh();
      const notes = out.warnings.slice(0, 5).map((w) => `• ${w}`).join('\n');
      Alert.alert('Paper created from the Word file', `${out.paper.sections.length} sections found.\n\nPlease check every question.${notes ? `\n\n${notes}` : ''}`, [
        { text: 'Later', style: 'cancel' },
        { text: 'Open', onPress: () => onOpen(out.paper.id) },
      ]);
    } catch (e) {
      Alert.alert(
        'Could not read that file',
        e.message === 'NOT_DOCX' ? 'Please choose a Word file saved as .docx. Old .doc files and PDFs cannot be read.'
          : e.message === 'NO_SECTIONS' ? 'No sections were found. Each section heading must start with I., II., III. and so on.'
          : `Something went wrong.\n\n${String(e?.message || e)}`
      );
    }
  };

  const importTd = async () => {
    try {
      const got = await pickPaperFile();
      if (!got) return;
      const { paper, exists } = got;
      const done = (mode) => savePicked(paper, mode, folder?.id || null).then(() => { refresh(); Alert.alert('Paper added', titleOf(paper)); }).catch(() => Alert.alert('Could not save', 'Please free up some phone storage and try again.'));
      if (!exists) return done('copy');
      Alert.alert('You already have this paper', 'Replace your copy with the one you picked, or keep both?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Keep both', onPress: () => done('copy') },
        { text: 'Replace', style: 'destructive', onPress: () => done('replace') },
      ]);
    } catch (e) {
      Alert.alert(
        'Could not open that file',
        e.message === 'NEWER' ? 'It was made with a newer version of the app. Please update the app.'
          : e.message === 'NOT_PAPER' ? 'This is not a Teachers Desk paper file.'
          : `Something went wrong while opening the file picker.\n\n${String(e?.message || e)}`
      );
    }
  };

  const importMenu = () => setSheet({
    type: 'menu',
    title: 'Import a paper',
    subtitle: folder ? `It will be added to “${folder.name}”` : 'What kind of file is it?',
    items: [
      { label: 'Teachers Desk file (.tdpaper)', hint: 'Sent from another Teachers Desk app', onPress: () => later(importTd) },
      {
        label: 'Word file (.docx)',
        hint: ready ? 'A paper made by this app, read back so you can edit it' : 'Set up the school header first',
        onPress: () => later(() => (ready ? importWord() : Alert.alert('School header needed', 'Set up your school header first, then import the Word file.'))),
      },
    ],
  });

  /* ---------- sharing: .tdpaper, Word or PDF ---------- */
  const shareAs = async (p, kind) => {
    setSheet(null);
    setBusy(kind === 'td' ? 'Preparing the file…' : `Preparing the ${kind === 'word' ? 'Word' : 'PDF'} file…`);
    try {
      if (kind === 'td') await sharePaper(p);
      else {
        const uri = await makeFile(p, kind);
        setBusy('');
        if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
        await Sharing.shareAsync(uri, { mimeType: mimeOf(kind), dialogTitle: kind === 'word' ? 'Save or share Word file' : 'Save or share PDF' });
      }
    } catch (e) {
      fail(e.message === 'NO_SHARE' ? new Error('Sharing is not available on this phone.') : e, 'Could not share');
    }
    setBusy('');
  };

  const shareMenu = (p) => setSheet({
    type: 'menu',
    title: 'Share as',
    subtitle: titleOf(p),
    items: [
      { label: 'Word file (.docx)', hint: 'To edit in Word, or import into Teachers Desk', onPress: () => shareAs(p, 'word') },
      { label: 'PDF', hint: 'To print or send', onPress: () => shareAs(p, 'pdf') },
      { label: 'Teachers Desk file (.tdpaper)', hint: 'Opens in another Teachers Desk app', onPress: () => shareAs(p, 'td') },
    ],
  });

  /* ---------- folders ---------- */
  const exportFolder = async (kind) => {
    setSheet(null);
    const list = papers.filter((p) => p.folderId === folder.id);
    try {
      setBusy('Preparing 1 of ' + list.length + '…');
      const uri = await makeZip(list, kind, `${folder.name}${folder.year ? ` ${folder.year}` : ''}`, (d, t) => setBusy(d < t ? `Preparing ${d + 1} of ${t}…` : 'Packing the files…'));
      setBusy('');
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
      await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'Save or share the folder' });
    } catch (e) {
      fail(e, 'Could not export the folder');
    }
    setBusy('');
  };

  const exportFolderMenu = () => {
    const n = counts[folder.id] || 0;
    if (!n) return Alert.alert('This folder is empty', 'Add some papers first.');
    setSheet({
      type: 'menu',
      title: 'Export whole folder',
      subtitle: `${n} paper${n === 1 ? '' : 's'} in one zip file`,
      items: [
        { label: 'Word files (.docx)', hint: 'Each paper as an editable Word file', onPress: () => exportFolder('word') },
        { label: 'PDF files', hint: 'Each paper ready to print', onPress: () => exportFolder('pdf') },
      ],
    });
  };

  const folderMenu = () => setSheet({
    type: 'menu',
    title: folder.name,
    subtitle: folder.year || undefined,
    items: [
      { label: 'Rename folder', onPress: () => setSheet({ type: 'folderForm', folder }) },
      { label: 'Delete folder', danger: true, onPress: () => later(askDeleteFolder) },
    ],
  });

  const askDeleteFolder = () => {
    const n = counts[folder.id] || 0;
    const go = async (withPapers) => { await deleteFolder(folder.id, withPapers); setOpenId(null); refresh(); };
    if (!n) return Alert.alert('Delete this folder?', folder.name, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => go(false) }]);
    Alert.alert(`Delete “${folder.name}”?`, `It has ${n} paper${n === 1 ? '' : 's'}. What should happen to them?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Keep the papers', onPress: () => go(false) },
      { text: `Delete ${n === 1 ? 'it' : 'all'} too`, style: 'destructive', onPress: () => go(true) },
    ]);
  };

  const saveFolder = async (name, year) => {
    const edit = sheet.folder;
    const after = sheet.after; // when the folder was made from the Move sheet
    setSheet(null);
    if (edit) await updateFolder(edit.id, name, year);
    else {
      const f = await createFolder(name, year);
      if (after) await after(f);
    }
    refresh();
  };

  /* ---------- moving ---------- */
  const moveSheet = (ids, from) => setSheet({
    type: 'move',
    ids,
    from,
  });

  const doMove = async (ids, target) => {
    setSheet(null);
    await movePapers(ids, target);
    setPicked(null);
    refresh();
  };

  /* ---------- one paper ---------- */
  const remove = (p) =>
    Alert.alert('Delete this paper?', titleOf(p), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deletePaper(p).then(refresh) },
    ]);

  const paperMenu = (p) => setSheet({
    type: 'menu',
    title: titleOf(p),
    subtitle: subOf(p),
    items: [
      { label: 'Open and edit', onPress: () => { setSheet(null); onOpen(p.id); } },
      { label: 'Share…', hint: 'Word, PDF or Teachers Desk file', onPress: () => shareMenu(p) },
      { label: 'Move to folder', onPress: () => moveSheet([p.id], p.folderId || null) },
      { label: 'Duplicate', onPress: () => { setSheet(null); duplicatePaper(p).then(refresh); } },
      { label: 'Delete', danger: true, onPress: () => later(() => remove(p)) },
    ],
  });

  const toggle = (id) => setPicked((cur) => {
    const next = new Set(cur);
    next.has(id) ? next.delete(id) : next.add(id);
    return next.size ? next : null;
  });

  /* ---------- screen ---------- */
  const selecting = !!picked;
  const rowOf = (p) => {
    const on = selecting && picked.has(p.id);
    return (
      <Pressable
        onPress={() => (selecting ? toggle(p.id) : onOpen(p.id))}
        onLongPress={() => !selecting && setPicked(new Set([p.id]))}
        style={[s.item, on && s.itemOn]}
      >
        {selecting && (
          <View style={[s.box, on && s.boxOn]}>
            {on && <Feather name="check" size={15} color={C.onAccent} />}
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.cardT}>{titleOf(p)}</Text>
          <Text style={s.cardS}>{subOf(p)}</Text>
          {!!(q && folderName(p)) && <Text style={s.where}>{folderName(p)}</Text>}
        </View>
        {!selecting && (
          <Pressable onPress={() => paperMenu(p)} hitSlop={10} style={s.dots}>
            <Text style={s.dotsT}>⋮</Text>
          </Pressable>
        )}
      </Pressable>
    );
  };

  const listTitle = q ? `Results for “${query.trim()}”` : folder ? 'Papers in this folder' : folders.length ? 'Not in a folder' : 'Recent';
  const yearNow = academicYearNow();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 230, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {folder ? (
          <>
            <Link label="‹ All papers" onPress={() => { setOpenId(null); setQuery(''); }} />
            <View style={s.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.h1} numberOfLines={2}>{folder.name}</Text>
                <Text style={s.h1sub}>{[folder.year, `${counts[folder.id] || 0} paper${counts[folder.id] === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable onPress={folderMenu} hitSlop={10} style={s.dotsBig}><Text style={s.dotsT}>⋯</Text></Pressable>
            </View>
          </>
        ) : (
          <View style={s.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.h1}>Papers</Text>
              <Text style={s.h1sub}>{yearNow}</Text>
            </View>
          </View>
        )}

        {papers.length > 0 && (
          <View style={s.search}>
            <GlassBg />
            <Text style={s.searchIc}>⌕</Text>
            <Input value={query} onChangeText={setQuery} placeholder="Search papers" returnKeyType="search" style={s.searchIn} />
          </View>
        )}

        <View style={s.chipRow}>
          <Pressable disabled={!ready} onPress={() => create('scan')} style={[s.chipBtn, !ready && { opacity: 0.4 }]}>
            <Feather name="camera" size={16} color={C.emerald} />
            <Text style={s.chipBtnT}>{folder ? 'Scan here' : 'Scan handwritten'}</Text>
          </Pressable>
          <Pressable onPress={importMenu} style={s.chipBtn}>
            <Feather name="upload" size={16} color={C.emerald} />
            <Text style={s.chipBtnT}>{folder ? 'Import here' : 'Import paper'}</Text>
          </Pressable>
          {!!folder && (
            <Pressable onPress={exportFolderMenu} style={s.chipBtn}>
              <Feather name="file-text" size={16} color={C.emerald} />
              <Text style={s.chipBtnT}>Export folder</Text>
            </Pressable>
          )}
        </View>

        {!folder && !q && (
          <View style={{ marginBottom: 8 }}>
            <View style={s.secRow}>
              <Text style={s.sec}>Folders</Text>
              <Link label="＋ New" onPress={() => setSheet({ type: 'folderForm', folder: null })} />
            </View>
            {folders.length ? (
              <View style={s.grid}>
                {folders.map((f) => (
                  <Pressable key={f.id} onPress={() => setOpenId(f.id)} style={[s.tile, { width: (width - 40 - 12) / 2 }]}>
                    <GlassBg />
                    <FolderGlyph />
                    <Text style={s.tileT} numberOfLines={2}>{f.name}</Text>
                    <Text style={s.cardS}>{[f.year, `${counts[f.id] || 0} paper${counts[f.id] === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={s.hint}>Keep papers together, for example “Half Yearly 2026–2027”, so they are easy to find at the end of the year.</Text>
            )}
          </View>
        )}

        {papers.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={s.sec}>{listTitle}</Text>
            <View style={s.card}>
              <GlassBg />
              {shown.length === 0 ? (
                <Text style={[s.hint, { paddingVertical: 8 }]}>{q ? 'No paper matches your search.' : folder ? 'No papers in this folder yet. Use “New paper here”, or move papers in from the main list.' : 'Every paper is inside a folder.'}</Text>
              ) : (
                shown.map((p, i) => (
                  <View key={p.id} style={i > 0 && { borderTopWidth: 1, borderTopColor: C.line }}>
                    {rowOf(p)}
                  </View>
                ))
              )}
            </View>
            {!selecting && shown.length > 1 && <Text style={s.tip}>Tip: press and hold a paper to select several and move them together.</Text>}
          </View>
        )}

        {papers.length === 0 && (
          <Text style={[s.hint, { marginTop: 20, textAlign: 'center' }]}>No papers yet. Tap “Create question paper” to make your first one.</Text>
        )}

        {!folder && school !== undefined && (
          <View style={[s.card, { marginTop: 18 }]}>
            <GlassBg />
            <Pressable onPress={() => (ready ? setShowHeader((v) => !v) : onSchool())} style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardT}>School header</Text>
                <Text style={s.cardS}>{ready ? 'Appears at the top of every new paper' : 'Set this up once before creating papers'}</Text>
              </View>
              <Text style={s.dotsT}>{ready ? (showHeader ? '▴' : '▾') : '›'}</Text>
            </Pressable>
            {ready && showHeader && (
              <>
                <View style={{ marginTop: 16 }}>
                  <HeaderPreview school={school} width={width - 80} showPaperLines={false} />
                </View>
                <Pressable onPress={onSchool} style={s.btnGhost}>
                  <Feather name="edit-2" size={17} color={C.emerald} />
                  <Text style={s.btnGhostT}>Edit school header</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
      </ScrollView>

      {!selecting && (
        <View style={[s.fab, { bottom: insets.bottom + 100 }]}>
          <Pressable onPress={() => (ready ? create('new') : onSchool())} style={s.cta}>
            <Feather name="plus" size={18} color={C.onAccent} />
            <Text style={s.ctaT}>{!ready ? 'Set up school header' : folder ? 'New paper here' : 'Create question paper'}</Text>
          </Pressable>
        </View>
      )}

      {selecting && (
        <View style={[s.selBar, { bottom: 96 }]}>
          <Text style={s.selT}>{picked.size} selected</Text>
          <Pressable onPress={() => setPicked(null)} style={s.selBtnGhost}><Text style={s.selGhostT}>Cancel</Text></Pressable>
          <Pressable onPress={() => moveSheet([...picked], folder?.id || null)} style={s.selBtn}><Text style={s.ctaT}>Move to folder</Text></Pressable>
        </View>
      )}

      {sheet?.type === 'menu' && <MenuSheet title={sheet.title} subtitle={sheet.subtitle} items={sheet.items} onClose={() => setSheet(null)} />}

      {sheet?.type === 'folderForm' && <FolderFormSheet initial={sheet.folder} onSave={saveFolder} onClose={() => setSheet(null)} />}

      {sheet?.type === 'move' && (
        <MoveSheet
          title={sheet.ids.length === 1 ? 'Move this paper' : `Move ${sheet.ids.length} papers`}
          folders={folders}
          counts={counts}
          current={sheet.from}
          onPick={(id) => doMove(sheet.ids, id)}
          onNew={() => setSheet({ type: 'folderForm', folder: null, after: (f) => movePapers(sheet.ids, f.id).then(() => setPicked(null)) })}
          onClose={() => setSheet(null)}
        />
      )}

      <Modal visible={!!busy} transparent animationType="fade">
        <View style={s.busyShade}>
          <View style={s.busyBox}>
            <ActivityIndicator color={C.emerald} size="large" />
            <Text style={s.busyT}>{busy}</Text>
          </View>
        </View>
      </Modal>

      {host}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { fontFamily: F.serif, fontSize: 38, color: C.text },
  h1sub: { fontFamily: F.sans, fontSize: 15, color: C.muted, marginTop: 2, marginBottom: 18 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 },
  card: { overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 30, padding: 18, marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center' },
  cardT: { fontFamily: F.sansBold, fontSize: 18, color: C.text },
  cardS: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  where: { fontFamily: F.sansMed, fontSize: 12.5, color: C.emerald, marginTop: 4 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 56, borderRadius: 28, backgroundColor: C.emerald, elevation: 6, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  ctaT: { fontFamily: F.sansBold, fontSize: 16, color: C.onAccent },
  btnGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 50, borderRadius: 25, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)', marginTop: 16 },
  btnGhostT: { fontFamily: F.sansBold, fontSize: 15, color: C.emerald },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sec: { fontFamily: F.sansMed, fontSize: 13, color: C.muted, letterSpacing: 0.8, textTransform: 'uppercase' },
  hint: { fontFamily: F.sans, fontSize: 14, color: C.muted, lineHeight: 20 },
  tip: { fontFamily: F.sans, fontSize: 12.5, color: C.muted, marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  search: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 27, paddingLeft: 18, marginBottom: 14 },
  searchIc: { fontSize: 20, color: C.muted, marginRight: 8 },
  searchIn: { flex: 1, borderWidth: 0, backgroundColor: 'transparent' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  chipBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingHorizontal: 16, borderRadius: 21, backgroundColor: C.emeraldSoft, borderWidth: 1, borderColor: 'rgba(183,207,156,0.4)' },
  chipBtnT: { fontFamily: F.sansBold, fontSize: 14, color: C.emerald },
  tileT: { fontFamily: F.sansBold, fontSize: 18, color: C.text },
  fab: { position: 'absolute', left: 20, right: 20 },
  tile: { overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 24, padding: 16, minHeight: 120 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  itemOn: { backgroundColor: C.emeraldSoft },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.muted, marginRight: 14, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.emerald, borderColor: C.emerald },
  dots: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  dotsBig: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  dotsT: { fontFamily: F.sansBold, fontSize: 24, color: C.text, lineHeight: 28 },
  selBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#17402B', borderWidth: 1, borderColor: C.line, borderRadius: 30, padding: 10, paddingLeft: 18 },
  selT: { flex: 1, fontFamily: F.sansBold, fontSize: 15, color: C.text },
  selBtnGhost: { height: 46, paddingHorizontal: 14, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  selGhostT: { fontFamily: F.sansBold, fontSize: 14, color: C.muted },
  selBtn: { height: 46, paddingHorizontal: 18, borderRadius: 23, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
  busyShade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  busyBox: { minWidth: 220, backgroundColor: '#10281B', borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 26, alignItems: 'center', gap: 14 },
  busyT: { fontFamily: F.sansMed, fontSize: 15, color: C.text, textAlign: 'center' },
});