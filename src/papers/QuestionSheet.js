import React, { useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { C, F } from '../theme';
import { Button } from '../ui';
import { Sheet, Label, Input, Chips, Stepper, Link } from './FormBits';
import { TYPES, typeOf, newQuestion, likeQuestion, isTextBlock, newSub, subProblem, passageBundle, hasLeft, hasRight, words, isBlank, LEFT_TYPES } from './PaperModel';
import Picture from './Picture';
import PicturePicker from './PicturePicker';
import { SHAPES, builtIn } from './Pictures';

const TEXT_LABEL = {
  jumbled: 'Jumbled word', wordline: 'Word', fill: 'Sentence', mcq: 'Question', short: 'Question', long: 'Question', draw: 'Question',
  passage: 'Passage', heading: 'Heading or instruction',
};

// Returns a message if the question is not ready to be saved.
function problem(q) {
  if (q.type === 'passage' && !q.text.trim()) return 'Type or paste the passage first.';
  if (q.type === 'heading' && !q.text.trim()) return 'Type the heading first.';
  if (['mcq', 'fill', 'jumbled', 'wordline', 'short', 'long', 'draw'].includes(q.type) && !q.text.trim() && !(q.pic && ['mcq', 'short', 'long', 'draw'].includes(q.type))) return 'Type the question first.';
  if (q.type === 'mcq' && q.options.filter((o) => o.trim()).length < 2) return 'Add at least two options.';
  if (q.type === 'fill' && !q.text.includes('_')) return 'Add at least one blank.';
  if (q.type === 'missing' && !q.hidden.length) return 'Type a word and tap the letters to hide.';
  if (q.type === 'series' && !words(q.items).some(isBlank)) return 'Type the series and use _ for each blank.';
  if (q.type === 'odd' && q.words.filter((w) => w.trim()).length < 3) return 'Add at least three words.';
  if (q.type === 'grid' && !q.rows.trim()) return 'Type the letters.';
  if (q.type === 'match' && q.pairs.filter((p) => hasLeft(p) && hasRight(p)).length < 2) return 'Fill at least two rows.';
  return null;
}

// One list for both Add question and Change type, so every type is always shown.
function TypePicker({ current, onPick }) {
  return (
    <View style={s.grid}>
      {TYPES.map((t) => (
        <Pressable key={t.id} onPress={() => onPick(t.id)} style={[s.card, t.id === current && s.cardOn]}>
          <Text style={s.typeT}>{t.label}</Text>
          <Text style={s.typeH}>{t.hint}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// One question about a passage, filled in inside the passage form.
function SubQuestion({ n, sub, onChange, onRemove }) {
  const set = (patch) => onChange({ ...sub, ...patch });
  return (
    <View style={s.sub}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={s.typeT}>Question {n}</Text>
        <Link label="Remove" onPress={onRemove} />
      </View>
      <Chips options={[{ id: 'short', label: 'Write the answer' }, { id: 'mcq', label: 'Choose the answer' }, { id: 'fill', label: 'Fill in the blank' }]} value={sub.type} onChange={(v) => set({ type: v })} />
      <Input bold style={{ marginTop: 10 }} multiline value={sub.text} onChangeText={(v) => set({ text: v })} placeholder={sub.type === 'fill' ? 'The crow drank the ______ happily.' : 'Type the question'} />
      {sub.type === 'fill' && <Link label="+ Add a blank" onPress={() => set({ text: `${sub.text.trimEnd()} ______ `.trimStart() })} />}
      {sub.type === 'mcq' && sub.options.map((o, i) => (
        <Input bold key={i} style={{ marginTop: 8 }} value={o} placeholder={`Option ${String.fromCharCode(65 + i)}`} onChangeText={(v) => set({ options: sub.options.map((x, j) => (j === i ? v : x)) })} />
      ))}
      {sub.type === 'short' && (
        <>
          <Label>Writing lines</Label>
          <Stepper value={sub.lines} min={0} max={10} onChange={(v) => set({ lines: v })} />
        </>
      )}
    </View>
  );
}

function PicButton({ value, onPick, onRemove, label }) {
  return (
    <View style={{ flex: 1, alignItems: 'flex-start' }}>
      {value ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={onPick} style={s.thumb}><Picture source={value} size={44} /></Pressable>
          <Link label="Remove" onPress={onRemove} />
        </View>
      ) : (
        <Link label={label} onPress={onPick} />
      )}
    </View>
  );
}

export default function QuestionSheet({ question, firstQuestion, sectionFixed, scanPages, onSave, onClose, onMove, onDuplicate, onDelete }) {
  // null = choose a type first (only for the first question of a section)
  const [q, setQ] = useState(() => question || (firstQuestion ? likeQuestion(firstQuestion) : null));
  const [choosing, setChoosing] = useState(false);
  const [picking, setPicking] = useState(null); // function that receives the picture
  const drafts = useRef({}); // keeps what was typed if the teacher switches type and back
  const [marks, setMarks] = useState(question?.marks != null ? String(question.marks) : '');
  const isNew = !question;

  const chooseType = (type) => {
    if (q) drafts.current[q.type] = q;
    const next = drafts.current[type] || newQuestion(type);
    setQ(q ? { ...next, id: q.id, text: q.text, gap: q.gap, pic: q.pic, picSize: q.picSize, picSide: q.picSide } : next); // the typed text is kept
    setChoosing(false);
  };

  if (!q || choosing) {
    return (
      <Sheet title="What kind of question?" onClose={q ? () => setChoosing(false) : onClose}>
        <TypePicker current={q?.type} onPick={chooseType} />
      </Sheet>
    );
  }

  const set = (patch) => setQ((p) => ({ ...p, ...patch }));
  const setAt = (key, i, v) => set({ [key]: q[key].map((x, j) => (j === i ? v : x)) });
  const withQuestions = q.type === 'passage' && isNew; // passage, heading and questions in one go
  const subs = q.subs || [];
  const error = problem(q) || (withQuestions ? subProblem(subs) : null);
  const noMarks = isTextBlock(q) || !!sectionFixed;

  if (picking) {
    return <PicturePicker scanPages={scanPages} onClose={() => setPicking(null)} onPick={(ref) => { picking(ref); setPicking(null); }} />;
  }
  // Updates one match row using the latest state, so it is safe after the picker closes.
  const setPair = (i, patch) => setQ((p) => ({ ...p, pairs: p.pairs.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));

  const save = () => {
    const m = parseFloat(marks);
    if (withQuestions) return onSave(passageBundle(q));
    const out = { ...q, marks: !noMarks && marks.trim() && m >= 0 ? m : null };
    if (out.type === 'match') out.pairs = out.pairs.filter((p) => hasLeft(p) || hasRight(p));
    onSave(out);
  };

  return (
    <Sheet title={typeOf(q.type).label} onClose={onClose}>
      <Link label="Change type" onPress={() => setChoosing(true)} />
      {q.type === 'passage' && (
        <>
          <Label>Passage title (optional)</Label>
          <Input value={q.title} onChangeText={(v) => set({ title: v })} placeholder="e.g. The Thirsty Crow" />
        </>
      )}
      <Label>{TEXT_LABEL[q.type] || 'Instruction (optional)'}</Label>
      <Input bold={q.type !== 'jumbled' && q.type !== 'wordline'} value={q.text} onChangeText={(v) => set({ text: v })} multiline={q.type !== 'jumbled' && q.type !== 'wordline'} style={q.type === 'passage' ? { minHeight: 180 } : null} autoCapitalize={q.type === 'jumbled' ? 'characters' : 'sentences'} />
      {isTextBlock(q) && (
        <>
          <Label>Question numbers after this</Label>
          <Chips options={[{ id: 'yes', label: 'Start again from 1' }, { id: 'no', label: 'Carry on' }]} value={q.restart ? 'yes' : 'no'} onChange={(v) => set({ restart: v === 'yes' })} />
          <Text style={[s.typeH, { marginTop: 6 }]}>Not used when the paper numbers questions straight through.</Text>
        </>
      )}
      {withQuestions && (
        <>
          <Label>Heading after the passage (optional)</Label>
          <Input bold value={q.headingText || ''} onChangeText={(v) => set({ headingText: v })} placeholder="e.g. Answer the following questions." />
          <Link label="Use: Answer the following questions." onPress={() => set({ headingText: 'Answer the following questions.' })} />
          <Label>Questions about this passage</Label>
          {subs.map((x, i) => (
            <SubQuestion key={i} n={i + 1} sub={x} onChange={(v) => set({ subs: subs.map((y, j) => (j === i ? v : y)) })} onRemove={() => set({ subs: subs.filter((_, j) => j !== i) })} />
          ))}
          <Button label={subs.length ? '+ Add another question' : '+ Add a question'} onPress={() => set({ subs: [...subs, newSub(subs[subs.length - 1])] })} />
        </>
      )}
      {q.type === 'fill' && <Link label="+ Add a blank" onPress={() => set({ text: `${q.text.trimEnd()} ______ `.trimStart() })} />}

      {q.type === 'mcq' && (
        <>
          {q.options.map((o, i) => (
            <View key={i}>
              <Label>Option {String.fromCharCode(65 + i)}</Label>
              <Input bold value={o} onChangeText={(v) => setAt('options', i, v)} />
            </View>
          ))}
          {q.options.length < 6 && <Link label="+ Add option" onPress={() => set({ options: [...q.options, ''] })} />}
          <Label>Options layout</Label>
          <Chips options={[{ id: 'row', label: 'Side by side' }, { id: 'column', label: 'One below another' }]} value={q.layout} onChange={(v) => set({ layout: v })} />
        </>
      )}

      {q.type === 'missing' && (
        <>
          <Label>Word</Label>
          <Input value={q.word} autoCapitalize="characters" onChangeText={(v) => set({ word: v.replace(/\s/g, ''), hidden: [] })} />
          <Label>Tap the letters to hide</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.word.split('').map((c, i) => {
              const off = q.hidden.includes(i);
              return (
                <Pressable key={i} onPress={() => set({ hidden: off ? q.hidden.filter((x) => x !== i) : [...q.hidden, i] })} style={[s.letter, off && { backgroundColor: C.emerald }]}>
                  <Text style={[s.typeT, off && { color: C.onAccent }]}>{off ? '_' : c}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {q.type === 'series' && (
        <>
          <Label>Series (space between each, _ for a blank)</Label>
          <Input value={q.items} onChangeText={(v) => set({ items: v })} placeholder="I _ K _ M _ O" />
          <Label>Blank looks like</Label>
          <Chips options={[{ id: 'line', label: 'A line ____' }, { id: 'box', label: 'A box ☐' }]} value={q.boxed ? 'box' : 'line'} onChange={(v) => set({ boxed: v === 'box' })} />
        </>
      )}

      {q.type === 'odd' && (
        <>
          {q.words.map((w, i) => (
            <View key={i}>
              <Label>Word {i + 1}</Label>
              <Input value={w} onChangeText={(v) => setAt('words', i, v)} />
            </View>
          ))}
          {q.words.length < 5 && <Link label="+ Add word" onPress={() => set({ words: [...q.words, ''] })} />}
        </>
      )}

      {q.type === 'grid' && (
        <>
          <Label>Letters or words (one row per line, space between each)</Label>
          <Input value={q.rows} onChangeText={(v) => set({ rows: v })} placeholder={'B O C D\nI K O A'} multiline autoCapitalize="characters" />
          <Label>Around each one</Label>
          <Chips options={[{ id: 'none', label: 'Nothing' }, ...SHAPES.map((id) => ({ id, label: builtIn(`b:${id}`).label }))]} value={q.shape} onChange={(v) => set({ shape: v })} />
          <Label>How many correct answers</Label>
          <Stepper value={q.answers} onChange={(v) => set({ answers: v })} />
        </>
      )}

      {q.type === 'boxes' && (
        <>
          <Label>Number of boxes</Label>
          <Stepper value={q.count} onChange={(v) => set({ count: v })} />
          <Label>Boxes in each row</Label>
          <Stepper value={q.perRow} min={2} max={6} onChange={(v) => set({ perRow: v })} />
        </>
      )}

      {q.type === 'match' && (
        <>
          {q.pairs.map((p, i) => (
            <View key={i}>
              <Label>Row {i + 1} (as it should print)</Label>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Input bold style={{ flex: 1 }} value={p.left} placeholder="Left" onChangeText={(v) => setPair(i, { left: v })} />
                <Input bold style={{ flex: 1 }} value={p.right} placeholder="Right" onChangeText={(v) => setPair(i, { right: v })} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <PicButton label="+ Left picture" value={p.leftPic} onPick={() => setPicking(() => (ref) => setPair(i, { leftPic: ref }))} onRemove={() => setPair(i, { leftPic: null })} />
                <PicButton label="+ Right picture" value={p.rightPic} onPick={() => setPicking(() => (ref) => setPair(i, { rightPic: ref }))} onRemove={() => setPair(i, { rightPic: null })} />
              </View>
            </View>
          ))}
          {q.pairs.length < 12 && <Link label="+ Add row" onPress={() => set({ pairs: [...q.pairs, { left: '', right: '' }] })} />}
          <Label>Answer space</Label>
          <Chips options={[{ id: 'none', label: 'Draw lines' }, { id: 'blank', label: 'Brackets' }, { id: 'dash', label: 'Dash  –' }]} value={q.answer} onChange={(v) => set({ answer: v })} />
        </>
      )}

      {(q.type === 'short' || q.type === 'long') && (
        <>
          <Label>Writing lines</Label>
          <Stepper value={q.lines} min={0} onChange={(v) => set({ lines: v })} />
        </>
      )}

      {q.type === 'draw' && (
        <>
          <Label>Drawing space</Label>
          <Chips options={[{ id: 's', label: 'Small' }, { id: 'm', label: 'Medium' }, { id: 'l', label: 'Large' }]} value={q.space} onChange={(v) => set({ space: v })} />
        </>
      )}

      {q.type !== 'match' && (
        <>
          <Label>Picture (optional)</Label>
          <View style={{ flexDirection: 'row' }}>
            <PicButton label="+ Add picture" value={q.pic} onPick={() => setPicking(() => (ref) => set({ pic: ref }))} onRemove={() => set({ pic: null })} />
          </View>
          {!!q.pic && <Chips options={[{ id: 's', label: 'Small' }, { id: 'm', label: 'Medium' }, { id: 'l', label: 'Large' }]} value={q.picSize || 'm'} onChange={(v) => set({ picSize: v })} />}
          {!!q.pic && LEFT_TYPES.includes(q.type) && (
            <>
              <Label>Picture position</Label>
              <Chips options={[{ id: 'below', label: 'Below the text' }, { id: 'left', label: 'Left of the text' }]} value={q.picSide === 'left' ? 'left' : 'below'} onChange={(v) => set({ picSide: v })} />
            </>
          )}
        </>
      )}

      <Label>Space above</Label>
      <Chips options={[{ id: 'small', label: 'Small' }, { id: 'normal', label: 'Normal' }, { id: 'large', label: 'Large' }]} value={q.gap} onChange={(v) => set({ gap: v })} />
      {!noMarks && (
        <>
          <Label>Total marks for this question (empty = automatic)</Label>
          <Input value={marks} onChangeText={setMarks} keyboardType="decimal-pad" placeholder="Automatic" />
        </>
      )}
      {!!sectionFixed && !isTextBlock(q) && <Text style={[s.typeH, { marginTop: 14 }]}>This section has fixed marks, so the question needs none.</Text>}

      {!!error && <Text style={[s.typeH, { marginTop: 16 }]}>{error}</Text>}
      <Button label={withQuestions ? `Save passage${subs.some((x) => x.text.trim()) ? ' and questions' : ''}` : isTextBlock(q) ? 'Save' : 'Save question'} variant="saffron" disabled={!!error} onPress={save} style={{ marginTop: 14 }} />
      {!isNew && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
          <Link label="Move up" onPress={() => onMove(-1)} />
          <Link label="Move down" onPress={() => onMove(1)} />
          <Link label="Duplicate" onPress={onDuplicate} />
          <Link label="Delete" onPress={onDelete} />
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  thumb: { backgroundColor: '#fff', borderRadius: 10, padding: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: 8 },
  card: { width: '48.5%', minHeight: 78, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, marginTop: 10 },
  sub: { marginTop: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  cardOn: { borderColor: C.emerald, backgroundColor: C.emeraldSoft },
  typeT: { fontFamily: F.sansBold, fontSize: 15, color: C.text },
  typeH: { fontFamily: F.sans, fontSize: 13, color: C.muted, marginTop: 2 },
  letter: { width: 44, height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
});