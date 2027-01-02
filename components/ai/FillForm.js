'use client';

import { useEffect, useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { aiAPI } from '../../lib/api';
import { fileText, READS } from '../../lib/documents/text';
import { errorText } from '../../lib/people';

const MOST = 20000;
const KINDS = ['text', 'textarea', 'number', 'date', 'email', 'url', 'tel', 'time', 'month'];
// The fields that can be read from a text. A form with only one or two is faster by hand.
export const canFill = (fields, least = 3) => {
  const list = fields.filter((f) => f.name && !f.render && !f.disabled && !f.readOnly && (f.options || KINDS.includes(f.type || 'text')));
  return list.length >= least ? list : [];
};

// Paste an email, a job post or a note, and the form fills itself in. Nothing is saved before the person does that.
// `fields` is a list, or a function that returns one. `start` is a text that Ask AI prepared; it is read at once.
export default function FillForm({ title, fields: given, form, set, onClose, start = '' }) {
  const [text, setText] = useState(start);
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [done, setDone] = useState(null); // { labels, before }
  const fill = async () => {
    setBusy(true);
    setFailure('');
    const fields = typeof given === 'function' ? given() : given;
    try {
      const asked = fields.map((f) => ({ name: f.name, label: f.label, hint: typeof f.hint === 'string' ? f.hint : '', type: f.options ? 'select' : f.type || 'text', max: f.maxLength, options: f.options?.filter(([v]) => v !== '' && v !== null).map(([v, label]) => [String(v), String(label)]) }));
      const { values } = (await aiAPI.fill({ title, text, fields: asked })).data.data;
      const names = Object.keys(values);
      if (names.length) {
        setDone({ labels: fields.filter((f) => names.includes(f.name)).map((f) => f.label), before: Object.fromEntries(names.map((n) => [n, form[n]])) });
        set(values);
      } else setFailure('Nothing in this text fits the form.');
    } catch (err) {
      setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.'));
    }
    setBusy(false);
  };
  const begun = useRef(false);
  useEffect(() => {
    if (start && !begun.current) { begun.current = true; fill(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const take = async (file) => {
    if (!file) return;
    setBusy(true);
    setFailure('');
    try {
      setText((await fileText(file)).slice(0, MOST));
    } catch (err) {
      setFailure(err.message || 'This file could not be read.');
    }
    setBusy(false);
  };
  return (
    <section aria-label="Fill in from a text" className="rounded-lg border border-line bg-canvas p-3">
      {done ? (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <p role="status" className="min-w-0 flex-1 basis-56"><span className="font-semibold text-brand">Filled in, please check it:</span> {done.labels.join(', ')}</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => { set(done.before); setDone(null); }} className="btn-quiet btn-sm">Undo</button>
            <button type="button" onClick={onClose} className="btn-secondary btn-sm">Done</button>
          </div>
        </div>
      ) : (
        <>
          <textarea autoFocus aria-label="The text to read" rows={4} maxLength={MOST} placeholder="Paste an email, a chat, a job post or your notes, or choose a PDF or Word file" value={text} onChange={(e) => setText(e.target.value)} className="input" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy || !text.trim()} onClick={fill} className="btn-primary btn-sm"><Sparkles size={15} strokeWidth={1.75} /> {busy ? 'Reading…' : 'Fill in the form'}</button>
            <button type="button" disabled={busy} onClick={() => input.current.click()} className="btn-secondary btn-sm"><FileUp size={15} strokeWidth={1.75} /> Choose a file</button>
            <input ref={input} type="file" hidden accept={READS} aria-label="A file to read" onChange={(e) => { take(e.target.files[0]); e.target.value = ''; }} />
            <button type="button" disabled={busy} onClick={onClose} className="btn-quiet btn-sm">Cancel</button>
          </div>
        </>
      )}
      {failure && <p role="alert" className="mt-2 rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p>}
    </section>
  );
}
