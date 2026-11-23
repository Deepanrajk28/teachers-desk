import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, BackHandler, AppState, ActivityIndicator, ScrollView, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Feather from './src/icons';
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
      <Pressable onPress={() => setScreen(id)} style={s.item}>
        <Feather name={icon} size={22} color={on ? C.emerald : 'rgba(247,248,251,0.6)'} />
        <Text style={[s.itemT, on && { color: C.emerald }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.dock, { bottom: insets.bottom + 16 }]}>
      <Item id="home" icon="calendar" label="Duties" />
      <Pressable onPress={() => setScreen('upload')} style={s.plus}>
        <Feather name="upload" size={22} color={C.onAccent} />
      </Pressable>
      <Item id="settings" icon="sliders" label="Settings" />
    </View>
  );
}

function Root() {
  const [state, setState] = useState(null);
  const [screen, setScreen] = useState('home');
  const [draft, setDraft] = useState(null);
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
      if (screen !== 'home') { setScreen('home'); return true; }
      return false;
    });
    return () => h.remove();
  }, [screen]);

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
  const full = screen === 'upload' || screen === 'review' || screen === 'edit';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Image source={require('./assets/bg.jpg')} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <StatusBar style="light" />
      {screen === 'home' && <Home duties={duties} times={state.times} initial={state.initial} notifOn={notifOn} onUpload={() => setScreen('upload')} onEdit={() => setScreen('edit')} onNotif={enableNotif} />}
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
        />
      )}
      {screen === 'upload' && (
        <Upload onBack={() => setScreen('home')} onRead={(rows) => { setDraft(rows); setScreen('review'); }} />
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
  useEffect(() => {
    if (global.ErrorUtils) global.ErrorUtils.setGlobalHandler((e) => setCrash(e));
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  if (crash) return <ErrorScreen error={crash} />;
  return (
    <Boundary>
      <SafeAreaProvider>
        <Root />
      </SafeAreaProvider>
    </Boundary>
  );
}

const s = StyleSheet.create({
  dock: { position: 'absolute', left: 36, right: 36, height: 70, borderRadius: 35, backgroundColor: C.surfaceUp, borderWidth: 1, borderColor: 'rgba(242,246,243,0.14)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', elevation: 10, shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  item: { alignItems: 'center', gap: 3, width: 80 },
  itemT: { fontFamily: F.sansMed, fontSize: 12, color: 'rgba(247,248,251,0.6)' },
  plus: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
});
