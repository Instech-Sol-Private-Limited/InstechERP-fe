'use client';

import { useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { aiAPI, tasksAPI } from '../../lib/api';
import { fileText, READS } from '../../lib/documents/text';
import { errorText, localToday } from '../../lib/people';
import Suggestions from './Suggestions';

const MOST = 20000;

// The notes of a meeting or a chat become to-dos, each with the sentence it comes from.
export default function TodosFromText({ why, onDone, onClose }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState('');
  const [found, setFound] = useState(null);
  const input = useRef(null);
  const attempt = async (what, call, message) => {
    setBusy(what);
    setFailure('');
    try { await call(); } catch (err) { setFailure(err.response || !err.message ? errorText(err, message) : err.message); }
    setBusy('');
  };
  const read = () => attempt('read', async () => setFound((await aiAPI.todos(text)).data.data), 'The AI did not answer. Check your connection and try again.');
  const take = (file) => file && attempt('file', async () => setText((await fileText(file)).slice(0, MOST)), 'This file could not be read.');
  const people = found?.people || [];
  return (
    <Suggestions
      title="To-dos from a text" found={found} why={why} empty="Nothing in this text has to be done" one="to-do" many="to-dos"
      onDone={onDone} onClose={onClose}
      save={({ title, person, due }) => tasksAPI.create({ title, person: person || people[0]._id, dueDate: due })}
      more={(r, set) => (
        <div className="grid gap-2 sm:grid-cols-2">
          {people.length > 1 && <select aria-label="Who" value={r.person || people[0]._id} onChange={(e) => set({ person: e.target.value })} className="input">{people.map((p, i) => <option key={p._id} value={p._id}>{i ? p.name : 'Me'}</option>)}</select>}
          <input type="date" aria-label="By" min={localToday()} value={r.due} onChange={(e) => set({ due: e.target.value })} className="input" />
        </div>
      )}
    >
      <label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">Notes of a meeting, a chat or an email</span>
        <textarea autoFocus rows={12} maxLength={MOST} value={text} onChange={(e) => setText(e.target.value)} className="input" placeholder="Paste it here, or choose a PDF or Word file" /></label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!!busy || !text.trim()} onClick={read} className="btn-primary"><Sparkles size={15} strokeWidth={1.75} /> {busy === 'read' ? 'Reading…' : 'Find the to-dos'}</button>
        <button type="button" disabled={!!busy} onClick={() => input.current.click()} className="btn-secondary"><FileUp size={15} strokeWidth={1.75} /> Choose a file</button>
        <input ref={input} type="file" hidden accept={READS} aria-label="A file to read" onChange={(e) => { take(e.target.files[0]); e.target.value = ''; }} />
      </div>
      <p className="mt-3 text-[13px] text-ink-3">The text itself is not kept. Nothing is added before you say so.</p>
      {failure && <p role="alert" className="mt-3 rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p>}
    </Suggestions>
  );
}
