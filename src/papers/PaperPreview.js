import React from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import HeaderPreview from './HeaderPreview';
import Picture from './Picture';
import { builtIn } from './Pictures';
import { typeOf, words, isBlank, numeralOf, marksLabel, numberMap, picLeft } from './PaperModel';

// All sizes are in A4 points and multiplied by k = width / 595.
const SPACE = { s: 90, m: 160, l: 260 };
const GAP = { small: 3, normal: 8, large: 18 };
const BLANK = '__________';
const PIC = { s: 50, m: 80, l: 130 };

// **word** inside any text is drawn bold.
function rich(children) {
  const flat = React.Children.toArray(children);
  if (!flat.length || !flat.every((c) => typeof c === 'string' || typeof c === 'number')) return children;
  const str = flat.join('');
  if (!str.includes('**')) return children;
  return str.split(/\*\*([\s\S]+?)\*\*/).map((p, i) => (i % 2 ? <Text key={i} style={{ fontWeight: '700' }}>{p}</Text> : p));
}

function T({ k, size = 12, bold, center, style, children }) {
  return (
    <Text allowFontScaling={false} style={[{ fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif', color: '#111', fontSize: size * k, lineHeight: size * k * 1.4, fontWeight: bold ? '700' : '400', textAlign: center ? 'center' : 'left' }, style]}>
      {rich(children)}
    </Text>
  );
}

function Cells({ items, perRow, k, render }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {items.map((x, i) => (
        <View key={i} style={{ width: `${100 / perRow}%`, alignItems: 'flex-start', paddingVertical: 5 * k }}>{render(x, i)}</View>
      ))}
    </View>
  );
}

function Lines({ count, k }) {
  return Array.from({ length: count }, (_, i) => <View key={i} style={{ height: 24 * k, borderBottomWidth: 0.5, borderBottomColor: '#777' }} />);
}

// A letter or word written inside an outline shape.
function InShape({ shape, label, k }) {
  const p = builtIn(`b:${shape}`);
  if (!p) return <T k={k} size={14}>{label}</T>;
  const size = 56 * k;
  const line = 14 * 1.4 * k;
  return (
    <View style={{ width: size, height: size }}>
      <Picture source={`b:${shape}`} size={size} />
      <T k={k} size={14} center style={{ position: 'absolute', left: 0, right: 0, top: (p.ty / 100) * size - line / 2 }}>{label}</T>
    </View>
  );
}

// One side of a matching row: picture, text, or both.
function Side({ text, pic, k, width, end }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center' }, width ? { width: width * k } : { flex: 1 }, end && { justifyContent: 'flex-end' }]}>
      {!!pic && <View style={{ marginRight: 8 * k }}><Picture source={pic} size={52 * k} /></View>}
      <T k={k} style={{ flexShrink: 1 }}>{text}</T>
    </View>
  );
}

// Width of the left column in dash mode: just wide enough for the longest left word.
const dashLeft = (q) => Math.round(Math.min(230, Math.max(60, Math.max(...q.pairs.map((p) => (p.left || '').replace(/\*\*/g, '').length * 6.4 + (p.leftPic ? 60 : 0))) + 10)));

function BodyInner({ q, k }) {
  const picture = !!q.pic && <View style={{ alignItems: 'flex-start', paddingVertical: 4 * k }}><Picture source={q.pic} size={PIC[q.picSize || 'm'] * k} /></View>;
  const text = (
    <>
      {!!q.text.trim() && <T k={k}>{q.text.trim()}</T>}
      {picture}
    </>
  );
  switch (q.type) {
    case 'mcq':
      return (
        <>
          {text}
          <View style={{ flexDirection: q.layout === 'row' ? 'row' : 'column', flexWrap: 'wrap' }}>
            {q.options.filter((o) => o.trim()).map((o, i) => (
              <T key={i} k={k} style={q.layout === 'row' ? { width: '25%' } : null}>{String.fromCharCode(65 + i)}) {o}</T>
            ))}
          </View>
        </>
      );
    case 'fill':
      return (<><T k={k}>{q.text.replace(/_+/g, BLANK)}</T>{picture}</>);
    case 'missing':
      return (
        <>
          {text}
          <T k={k}>{q.word.split('').map((c, i) => (q.hidden.includes(i) ? '__' : c)).join('  ')}</T>
        </>
      );
    case 'series':
      return (
        <>
          {text}
          <Cells k={k} perRow={words(q.items).length <= 12 ? Math.max(8, words(q.items).length) : 10} items={words(q.items)} render={(x) => (isBlank(x) ? (q.boxed ? <View style={{ width: 30 * k, height: 22 * k, borderWidth: 1, borderColor: '#111' }} /> : <T k={k} size={13}>_____</T>) : <T k={k} size={13}>{x}</T>)} />
        </>
      );
    case 'jumbled':
    case 'wordline':
      return (
        <>
          <View style={{ flexDirection: 'row' }}>
            <T k={k} style={{ width: 110 * k }}>{q.text}</T>
            <T k={k} style={{ width: 24 * k }}>–</T>
            <T k={k}>{BLANK}{BLANK}</T>
          </View>
          {picture}
        </>
      );
    case 'odd':
      return (
        <>
          {text}
          <View style={{ flexDirection: 'row' }}>
            {q.words.filter((w) => w.trim()).map((w, i) => <T key={i} k={k} style={{ flex: 1 }}>{w}</T>)}
          </View>
        </>
      );
    case 'grid': {
      const rows = q.rows.split('\n').map(words).filter((r) => r.length);
      const cols = Math.max(1, ...rows.map((r) => r.length));
      return (
        <>
          {text}
          {rows.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {Array.from({ length: cols }, (_, j) => (
                <View key={j} style={{ width: `${Math.min(25, 100 / cols)}%`, alignItems: 'flex-start', paddingVertical: 6 * k }}>
                  {!!r[j] && (
                    <InShape shape={q.shape} label={r[j]} k={k} />
                  )}
                </View>
              ))}
            </View>
          ))}
        </>
      );
    }
    case 'boxes':
      return (
        <>
          {text}
          <Cells k={k} perRow={q.perRow} items={Array(q.count).fill(0)} render={() => <View style={{ width: 52 * k, height: 34 * k, borderWidth: 1, borderColor: '#111' }} />} />
        </>
      );
    case 'match':
      return (
        <>
          {text}
          {q.pairs.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 * k }}>
              <T k={k} style={{ width: 24 * k }}>{i + 1}.</T>
              {q.answer === 'dash' && !q.pairs.some((x) => x.leftPic || x.rightPic) ? (
                <T k={k} style={{ flex: 1 }}>{`${p.left} \u00A0–\u00A0 ${p.right}`}</T>
              ) : q.answer === 'dash' ? (
                <>
                  <Side text={p.left} pic={p.leftPic} k={k} end width={dashLeft(q)} />
                  <T k={k} style={{ width: 30 * k, textAlign: 'center' }}>–</T>
                  <Side text={p.right} pic={p.rightPic} k={k} />
                </>
              ) : (
                <>
                  <Side text={p.left} pic={p.leftPic} k={k} width={150} />
                  <T k={k} style={{ width: 50 * k, textAlign: 'center' }}>{q.answer === 'blank' ? '(      )' : ''}</T>
                  <Side text={p.right} pic={p.rightPic} k={k} />
                </>
              )}
            </View>
          ))}
        </>
      );
    case 'short':
    case 'long':
      return (<>{text}<Lines count={q.lines} k={k} /></>);
    case 'draw':
      return (<>{text}<View style={{ height: SPACE[q.space] * k }} /></>);
    case 'passage':
      return (
        <>
          {!!(q.title || '').trim() && <T k={k} bold center>{q.title.trim()}</T>}
          <T k={k} style={{ textAlign: 'justify' }}>{q.text.trim()}</T>
          {picture}
        </>
      );
    case 'heading':
      return (<><T k={k} bold>{q.text.trim()}</T>{picture}</>);
    default:
      return text;
  }
}

function Body({ q, k }) {
  if (!picLeft(q)) return <BodyInner q={q} k={k} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ marginRight: 10 * k }}><Picture source={q.pic} size={PIC[q.picSize || 'm'] * k} /></View>
      <View style={{ flex: 1 }}><BodyInner q={{ ...q, pic: null }} k={k} /></View>
    </View>
  );
}

export default function PaperPreview({ paper, width, onHeader, onSection, onQuestion, onAdd }) {
  const k = width / 595;
  const { info } = paper;
  const numbers = numberMap(paper);

  return (
    <View style={{ width, backgroundColor: '#fff', borderRadius: 6, overflow: 'hidden', paddingBottom: 40 * k }}>
      <Pressable onPress={onHeader}>
        <HeaderPreview school={paper.header} width={width} showPaperLines={false} title={`${info.exam} – ${info.year}`} />
        <View style={{ paddingHorizontal: 40 * k, marginTop: -22 * k }}>
          <View style={{ flexDirection: 'row', marginTop: 3 * k }}>
            <T k={k} bold style={{ flex: 1 }}>CLASS: {info.cls}</T>
            <T k={k} bold center style={{ flex: 2 }}>{info.subject}</T>
            <T k={k} bold style={{ flex: 1, textAlign: 'right' }}>MARKS: {info.totalMarks}</T>
          </View>
          {!!info.duration && <T k={k} bold style={{ textAlign: 'right' }}>TIME: {info.duration}</T>}
          {!!info.instructions && <T k={k} style={{ marginTop: 4 * k }}>{info.instructions}</T>}
        </View>
      </Pressable>

      <View style={{ paddingHorizontal: 40 * k }}>
        {paper.sections.map((sec, si) => (
          <View key={sec.id} style={{ marginTop: 14 * k }}>
            <Pressable onPress={() => onSection(sec.id)} style={{ flexDirection: 'row' }}>
              <T k={k} bold style={{ width: 28 * k }}>{numeralOf(sec, si)}.</T>
              <T k={k} bold style={{ flex: 1 }}>{sec.title}</T>
              <T k={k} bold style={{ width: 70 * k, textAlign: 'right' }}>{marksLabel(sec)}</T>
            </Pressable>
            {!!sec.wordBank.trim() && <T k={k} center style={{ marginTop: 4 * k }}>[ {words(sec.wordBank).join(' , ')} ]</T>}
            {sec.questions.map((q) => (
              <Pressable key={q.id} onPress={() => onQuestion(sec.id, q.id)} style={{ flexDirection: 'row', marginTop: GAP[q.gap] * k, paddingLeft: 28 * k }}>
                {typeOf(q.type).numbered && <T k={k} style={{ width: 24 * k }}>{numbers[q.id]}.</T>}
                <View style={{ flex: 1 }}><Body q={q} k={k} /></View>
              </Pressable>
            ))}
            <Pressable onPress={() => onAdd(sec.id)} style={{ marginTop: 8, marginLeft: 28 * k, marginRight: 84 * k, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: '#2BBE85', alignItems: 'center' }}>
              <Text style={{ color: '#0E3B2C', fontSize: 13 }}>+ Add question to {numeralOf(sec, si)}</Text>
            </Pressable>
          </View>
        ))}
        {!paper.sections.length && <T k={k} center style={{ marginTop: 60 * k, marginBottom: 100 * k, color: '#888' }}>Tap “Add section” to begin.</T>}
      </View>
    </View>
  );
}