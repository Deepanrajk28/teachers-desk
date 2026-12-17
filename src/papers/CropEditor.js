import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Modal, PanResponder, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImageManipulator from 'expo-image-manipulator';
import { C, F } from '../theme';

const MIN = 48; // smallest crop side on screen
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Full-screen crop + rotate for one page. onDone(page) gets the new { uri, width, height }.
export default function CropEditor({ page, onCancel, onDone }) {
  const insets = useSafeAreaInsets();
  const [img, setImg] = useState({ uri: page.uri, width: page.width, height: page.height });
  const [area, setArea] = useState(null); // available space for the picture
  const [rect, setRect] = useState(null);
  const [busy, setBusy] = useState(false);
  const rectRef = useRef(null);
  const dispRef = useRef({ w: 0, h: 0 });

  const disp = useMemo(() => {
    if (!area) return { w: 0, h: 0 };
    const k = Math.min(area.w / img.width, area.h / img.height);
    return { w: Math.round(img.width * k), h: Math.round(img.height * k) };
  }, [area, img]);

  useEffect(() => {
    dispRef.current = disp;
    if (disp.w) {
      const r = { x: 0, y: 0, w: disp.w, h: disp.h };
      rectRef.current = r;
      setRect(r);
    }
  }, [disp.w, disp.h]);

  const update = (r) => { rectRef.current = r; setRect(r); };

  const responder = (kind) => {
    let start = null;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { start = { ...rectRef.current }; },
      onPanResponderMove: (_, g) => {
        const { w: W, h: H } = dispRef.current;
        let { x, y, w, h } = start;
        if (kind === 'move') {
          update({ x: clamp(x + g.dx, 0, W - w), y: clamp(y + g.dy, 0, H - h), w, h });
          return;
        }
        let x1 = x, y1 = y, x2 = x + w, y2 = y + h;
        if (kind.includes('l')) x1 = clamp(x + g.dx, 0, x2 - MIN);
        if (kind.includes('r')) x2 = clamp(x + w + g.dx, x1 + MIN, W);
        if (kind.includes('t')) y1 = clamp(y + g.dy, 0, y2 - MIN);
        if (kind.includes('b')) y2 = clamp(y + h + g.dy, y1 + MIN, H);
        update({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
      },
    });
  };
  // One responder per handle, created once.
  const R = useRef(null);
  if (!R.current) {
    R.current = {};
    ['move', 'tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r'].forEach((k) => { R.current[k] = responder(k); });
  }

  const rotate = async () => {
    setBusy(true);
    try {
      const out = await ImageManipulator.manipulateAsync(img.uri, [{ rotate: 90 }], { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG });
      setImg({ uri: out.uri, width: out.width, height: out.height });
    } catch {}
    setBusy(false);
  };

  const apply = async () => {
    if (!rect) return;
    setBusy(true);
    try {
      const k = img.width / disp.w;
      const full = rect.w >= disp.w - 2 && rect.h >= disp.h - 2;
      if (full && img.uri === page.uri) { onDone(page); return; }
      const crop = {
        originX: clamp(Math.round(rect.x * k), 0, img.width - 1),
        originY: clamp(Math.round(rect.y * k), 0, img.height - 1),
        width: Math.round(rect.w * k),
        height: Math.round(rect.h * k),
      };
      crop.width = Math.max(1, Math.min(crop.width, img.width - crop.originX));
      crop.height = Math.max(1, Math.min(crop.height, img.height - crop.originY));
      const out = full ? img : await ImageManipulator.manipulateAsync(img.uri, [{ crop }], { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG });
      onDone({ ...page, uri: out.uri, width: out.width, height: out.height });
    } catch {
      setBusy(false);
    }
  };

  const H = 22; // visible handle size
  const Z = 44; // touch size
  const dot = (kind, style) => (
    <View key={kind} {...R.current[kind].panHandlers} style={[{ position: 'absolute', width: Z, height: Z, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View style={s.dot} />
    </View>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <View style={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
        <Text style={s.title}>Crop the page</Text>
        <Text style={s.hint}>Drag the corners or edges so only the writing is inside the frame.</Text>

        <View style={s.area} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {disp.w > 0 && (
            <View style={{ width: disp.w, height: disp.h }}>
              <Image source={{ uri: img.uri }} style={{ width: disp.w, height: disp.h }} />
              {rect && (
                <>
                  <View pointerEvents="none" style={[s.shade, { left: 0, top: 0, width: disp.w, height: rect.y }]} />
                  <View pointerEvents="none" style={[s.shade, { left: 0, top: rect.y + rect.h, width: disp.w, height: disp.h - rect.y - rect.h }]} />
                  <View pointerEvents="none" style={[s.shade, { left: 0, top: rect.y, width: rect.x, height: rect.h }]} />
                  <View pointerEvents="none" style={[s.shade, { left: rect.x + rect.w, top: rect.y, width: disp.w - rect.x - rect.w, height: rect.h }]} />
                  <View {...R.current.move.panHandlers} style={[s.frame, { left: rect.x, top: rect.y, width: rect.w, height: rect.h }]} />
                  {dot('t', { left: rect.x + rect.w / 2 - Z / 2, top: rect.y - Z / 2 })}
                  {dot('b', { left: rect.x + rect.w / 2 - Z / 2, top: rect.y + rect.h - Z / 2 })}
                  {dot('l', { left: rect.x - Z / 2, top: rect.y + rect.h / 2 - Z / 2 })}
                  {dot('r', { left: rect.x + rect.w - Z / 2, top: rect.y + rect.h / 2 - Z / 2 })}
                  {dot('tl', { left: rect.x - Z / 2, top: rect.y - Z / 2 })}
                  {dot('tr', { left: rect.x + rect.w - Z / 2, top: rect.y - Z / 2 })}
                  {dot('bl', { left: rect.x - Z / 2, top: rect.y + rect.h - Z / 2 })}
                  {dot('br', { left: rect.x + rect.w - Z / 2, top: rect.y + rect.h - Z / 2 })}
                </>
              )}
            </View>
          )}
        </View>

        <View style={s.bar}>
          <Pressable onPress={onCancel} style={s.ghost}><Text style={s.ghostT}>Cancel</Text></Pressable>
          <Pressable onPress={rotate} disabled={busy} style={s.ghost}><Text style={s.ghostT}>Rotate ⟳</Text></Pressable>
          <Pressable onPress={apply} disabled={busy} style={s.main}>
            {busy ? <ActivityIndicator color={C.onAccent} /> : <Text style={s.mainT}>Done</Text>}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07140E', paddingHorizontal: 16 },
  title: { fontFamily: F.sansBold, fontSize: 22, color: C.text },
  hint: { fontFamily: F.sans, fontSize: 14, color: C.muted, marginTop: 4, marginBottom: 10 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shade: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  frame: { position: 'absolute', borderWidth: 2, borderColor: C.emerald },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.emerald, borderWidth: 3, borderColor: '#07140E' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  ghost: { height: 50, paddingHorizontal: 18, borderRadius: 25, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  ghostT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  main: { flex: 1, height: 50, borderRadius: 25, backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center' },
  mainT: { fontFamily: F.sansBold, fontSize: 16, color: C.onAccent },
});