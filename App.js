import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, BackHandler, AppState, ActivityIndicator, ScrollView, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Feather from './src/icons';
import { GlassBg, Backdrop } from './src/ui';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, F } from './src/theme';
import { daysFromToday } from './src/dates';
import { loadState, saveState, dutiesOf, prune } from './src/storage';
import { ensurePermission, hasPermission, rescheduleAll, sendTest, setupChannel } from './src/notifications';
import Welcome from './src/screens/Welcome';
import Home from './src/screens/Home';
import Upload from './src/screens/Upload';
import Review from './src/screens/Review';
import Settings from './src/screens/Settings';
import Papers from './src/screens/Papers';
import SplashVideo from './src/SplashVideo';
import SchoolSetup from './src/screens/SchoolSetup';
import PaperSetup from './src/screens/PaperSetup';
import PaperEditor from './src/screens/PaperEditor';
import PaperExport from './src/screens/PaperExport';
import ScanPaper from './src/screens/ScanPaper';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.emerald} size="large" />
    </View>
  );
}

function ErrorScreen({ error }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 24, paddingTop: 80 }}>
      <Text style={{ color: C.text, fontSize: 22, marginBottom: 12 }}>Something went wrong</Text>
      <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>{String((error && (error.stack || error.message)) || error).slice(0, 1500)}</Text>
    </ScrollView>
  );
}

class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() { return this.state.error ? <ErrorScreen error={this.state.error} /> : this.props.children; }
}

function Dock({ screen, setScreen }) {
  const insets = useSafeAreaInsets();
  const Item = ({ id, icon, label }) => {
    const on = screen === id;
    return (
      <Pressable onPress={() => setScreen(id)} style={[s.item, on && s.itemOn]}>
        <Feather name={icon} size={21} color={on ? C.onAccent : C.muted} />
        <Text style={[s.itemT, on && { color: C.onAccent, fontFamily: F.sansBold }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.dock, { bottom: insets.bottom + 14 }]}>
      <GlassBg />
      <Item id="home" icon="calendar" label="Duty" />
      <Item id="papers" icon="file-text" label="Papers" />
      <Item id="upload" icon="upload" label="Upload" />
      <Item id="settings" icon="sliders" label="Settings" />
    </View>
  );
}

// Photo behind each screen. Busy screens (forms, editor) get more blur and a darker fade.
const BG = {
  desk: require('./assets/bg_desk.jpg'),
  notes: require('./assets/bg_notes.jpg'),
  class: require('./assets/bg_class.jpg'),
};
function backdropFor(screen) {
  switch (screen) {
    case 'home': return { source: BG.class, blur: 0, dim: 0.26 };
    case 'papers': return { source: BG.desk, blur: 1, dim: 0.36 };
    case 'upload': case 'review': case 'edit': return { source: BG.notes, blur: 2, dim: 0.42 };
    case 'settings': return { source: BG.class, blur: 4, dim: 0.5 };
    default: return { source: BG.desk, blur: 6, dim: 0.72 }; // school, paper setup, editor, export, scan
  }
}

function Root() {
  const [state, setState] = useState(null);
  const [screen, setScreen] = useState('home');
  const [draft, setDraft] = useState(null);
  const [paperId, setPaperId] = useState(null);
  const [details, setDetails] = useState(null); // paper whose details are being edited
  const [notifOn, setNotifOn] = useState(true);
  const [, setTick] = useState(0);
  const stateRef = useRef(null);

  const commit = useCallback(async (next) => {
    stateRef.current = next;
    setState(next);
    await saveState(next);
    try {
      await rescheduleAll(dutiesOf(next), next.times, next.morning);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      const st = await loadState();
      st.rows = prune(st.rows);
      stateRef.current = st;
      setState(st);
      try {
        await setupChannel();
        setNotifOn(await hasPermission());
        await rescheduleAll(dutiesOf(st), st.times, st.morning);
      } catch {}
    })();
    const sub = AppState.addEventListener('change', async (a) => {
      if (a === 'active') {
        setTick((t) => t + 1);
        setNotifOn(await hasPermission());
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'review') { setScreen('upload'); return true; }
      if (screen === 'export') { setScreen('editor'); return true; }
      if (screen === 'scan') { setScreen('papers'); return true; }
      if (screen === 'school' || screen === 'editor') { setScreen('papers'); return true; }
      if (screen === 'paperSetup') { setScreen(details ? 'editor' : 'papers'); return true; }
      if (screen !== 'home') { setScreen('home'); return true; }
      return false;
    });
    return () => h.remove();
  }, [screen, details]);

  const duties = useMemo(() => (state ? dutiesOf(state) : []), [state]);
  if (!state) return <Loading />;

  if (!state.initial) {
    return (
      <>
        <StatusBar style="light" />
        <Welcome
          onDone={async (initial) => {
            setNotifOn(await ensurePermission());
            commit({ ...state, initial });
          }}
        />
      </>
    );
  }

  const enableNotif = async () => setNotifOn(await ensurePermission());
  const full = ['review', 'edit', 'school', 'paperSetup', 'editor', 'export', 'scan'].includes(screen);
  const openPaper = (id) => { setPaperId(id); setScreen('editor'); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop {...backdropFor(screen)} />
      <StatusBar style="light" />
      {screen === 'home' && <Home duties={duties} times={state.times} initial={state.initial} notifOn={notifOn} onUpload={() => setScreen('upload')} onEdit={() => setScreen('edit')} onNotif={enableNotif} />}
      {screen === 'papers' && <Papers onSchool={() => setScreen('school')} onNew={() => { setDetails(null); setScreen('paperSetup'); }} onScan={() => setScreen('scan')} onOpen={openPaper} />}
      {screen === 'school' && <SchoolSetup onBack={() => setScreen('papers')} onSaved={() => setScreen('papers')} />}
      {screen === 'paperSetup' && <PaperSetup paper={details} onBack={() => setScreen(details ? 'editor' : 'papers')} onDone={openPaper} />}
      {screen === 'editor' && <PaperEditor id={paperId} onBack={() => setScreen('papers')} onDetails={(p) => { setDetails(p); setScreen('paperSetup'); }} onExport={() => setScreen('export')} />}
      {screen === 'scan' && <ScanPaper onBack={() => setScreen('papers')} onDone={openPaper} />}
      {screen === 'export' && <PaperExport id={paperId} onBack={() => setScreen('editor')} />}
      {screen === 'settings' && (
        <Settings
          initial={state.initial}
          times={state.times}
          onInitial={(initial) => commit({ ...state, initial })}
          onTimes={(times) => commit({ ...state, times })}
          morning={state.morning}
          onMorning={(morning) => commit({ ...state, morning })}
          onTest={async () => { await enableNotif(); await sendTest(); }}
          onClear={() => commit({ ...state, rows: {} })}
          onSchool={() => setScreen('school')}
        />
      )}
      {screen === 'upload' && (
        <Upload onBack={() => setScreen('home')} onManual={() => { setDraft([]); setScreen('review'); }} onRead={(rows) => { setDraft(rows); setScreen('review'); }} />
      )}
      {screen === 'review' && draft && (
        <Review
          rows={draft}
          initial={state.initial}
          onCancel={() => setScreen('upload')}
          onSave={async ({ rows, initial }) => {
            const merged = { ...state.rows };
            rows.forEach((r) => { merged[r.iso] = r; });
            await enableNotif();
            await commit({ ...state, initial, rows: prune(merged) });
            setDraft(null);
            setScreen('home');
          }}
        />
      )}
      {screen === 'edit' && (
        <Review
          editing
          rows={Object.values(state.rows).filter((r) => daysFromToday(r.iso) >= 0).sort((a, b) => (a.iso < b.iso ? -1 : 1))}
          initial={state.initial}
          onCancel={() => setScreen('home')}
          onSave={async ({ rows, initial }) => {
            const merged = { ...state.rows };
            rows.forEach((r) => { merged[r.iso] = r; });
            await commit({ ...state, initial, rows: prune(merged) });
            setScreen('home');
          }}
        />
      )}
      {!full && <Dock screen={screen} setScreen={setScreen} />}
    </View>
  );
}

export default function App() {
  const [crash, setCrash] = useState(null);
  const [intro, setIntro] = useState(true); // the opening video plays on every launch
  useEffect(() => {
    if (global.ErrorUtils) global.ErrorUtils.setGlobalHandler((e) => setCrash(e));
  }, []);
  if (crash) {
    SplashScreen.hideAsync().catch(() => {});
    return <ErrorScreen error={crash} />;
  }
  return (
    <Boundary>
      <SafeAreaProvider>
        <Root />
        {intro && <SplashVideo onReady={() => SplashScreen.hideAsync().catch(() => {})} onDone={() => setIntro(false)} />}
      </SafeAreaProvider>
    </Boundary>
  );
}

const s = StyleSheet.create({
  dock: { overflow: 'hidden', position: 'absolute', left: 16, right: 16, height: 72, borderRadius: 36, backgroundColor: C.surfaceUp, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6, elevation: 10, shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  item: { alignItems: 'center', justifyContent: 'center', gap: 2, width: 76, height: 58, borderRadius: 29 },
  itemOn: { backgroundColor: C.emerald },
  itemT: { fontFamily: F.sansMed, fontSize: 11.5, color: C.muted },
});