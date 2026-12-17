import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Sheet, Label, Input, Link } from './FormBits';
import { loadGemini, saveGemini, clearGemini } from './GeminiStore';
import { testGemini } from './GeminiRead';

export default function GeminiSetup({ onClose, onChanged }) {
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  useEffect(() => {
    loadGemini().then((g) => { setSaved(g.key); setModel(g.model); });
  }, []);

  const save = async () => {
    const k = key.trim() || saved;
    if (!k) return setMsg({ ok: false, text: 'Paste your key first.' });
    setBusy(true);
    setMsg(null);
    try {
      const ok = await testGemini({ key: k, model: model.trim(), good: '' });
      if (!ok) throw new Error('Unexpected reply');
      await saveGemini({ key: k, model: model.trim() });
      setSaved(k);
      setKey('');
      setMsg({ ok: true, text: 'Saved. Gemini is ready.' });
      onChanged?.();
    } catch (e) {
      setMsg({ ok: false, text: `Not saved: ${e.message}` });
    }
    setBusy(false);
  };

  const remove = async () => {
    await clearGemini();
    setSaved('');
    setKey('');
    setMsg({ ok: true, text: 'Key removed. The phone reader will be used.' });
    onChanged?.();
  };

  return (
    <Sheet title="Gemini reader" onClose={onClose}>
      <Text style={s.p}>Gemini reads handwriting much better than the phone reader. It needs internet and a free key from aistudio.google.com.</Text>
      <Text style={s.p}>Your cropped photos are sent to Google to be read. On the free tier Google may use them to improve its products. The key is stored only on this phone.</Text>
      {!!saved && <Text style={s.ok}>Key saved: ••••{saved.slice(-4)}</Text>}
      <Label>{saved ? 'Replace key (optional)' : 'Paste your key'}</Label>
      <Input value={key} onChangeText={setKey} placeholder="AIza..." autoCapitalize="none" autoCorrect={false} secureTextEntry />
      <Label>Model (leave empty for automatic)</Label>
      <Input value={model} onChangeText={setModel} placeholder="gemini-3.6-flash" autoCapitalize="none" autoCorrect={false} />
      <View style={{ marginTop: 20 }}>
        <Button label={busy ? 'Testing...' : 'Save and test'} variant="saffron" disabled={busy} onPress={save} />
      </View>
      {busy && <ActivityIndicator color={C.emerald} style={{ marginTop: 12 }} />}
      {!!msg && <Text style={[s.msg, { color: msg.ok ? C.emerald : '#FFB4A8' }]}>{msg.text}</Text>}
      {!!saved && <Link label="Remove saved key" onPress={remove} />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  p: { fontFamily: F.sans, fontSize: 13.5, color: C.muted, lineHeight: 20, marginTop: 10 },
  ok: { fontFamily: F.sansBold, fontSize: 14, color: C.emerald, marginTop: 14 },
  msg: { fontFamily: F.sansMed, fontSize: 14, marginTop: 12, lineHeight: 20 },
});