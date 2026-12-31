'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AI_PLACES } from '../../lib/ai';
import { aiAPI } from '../../lib/api';
import { Badge, Card, Empty, IconButton } from '../ui';

const FROM = { told: 'You told it', feedback: 'From what you said about its texts', edits: 'You often shorten its texts', colleagues: 'Several people have this' };

function Lesson({ lesson: l, shared, busy, run, canChange }) {
  const suggested = l.status === 'suggested';
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5">
      <div className="min-w-0 flex-1 basis-60">
        <p className={`break-words ${l.status === 'off' ? 'text-ink-3 line-through' : 'font-medium'}`}>{l.text}</p>
        <p className="text-[13px] text-ink-3">{AI_PLACES[l.feature]}. {shared && l.from === 'told' ? 'Added by hand' : FROM[l.from]}</p>
      </div>
      {canChange && (
        <div className="flex items-center gap-2">
          {suggested && <Badge tone="info" dot>Suggestion</Badge>}
          {suggested && <button type="button" disabled={busy} onClick={() => run(() => aiAPI.setLesson(l._id, 'on'), 'Everybody\'s texts follow this now')} className="btn-primary btn-sm">Use for everybody</button>}
          <button type="button" disabled={busy} onClick={() => run(() => aiAPI.setLesson(l._id, l.status === 'off' ? 'on' : 'off'))} className="btn-quiet btn-sm">{suggested ? 'No' : l.status === 'off' ? 'Switch on' : 'Switch off'}</button>
          {l.from === 'told' && <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => run(() => aiAPI.deleteLesson(l._id), 'Forgotten')} />}
        </div>
      )}
    </li>
  );
}

function AddLesson({ forAll, busy, run }) {
  const [text, setText] = useState('');
  const [feature, setFeature] = useState('');
  const add = async (e) => {
    e.preventDefault();
    if (await run(() => aiAPI.addLesson({ text: text.trim(), feature, forAll }), 'It will remember that')) setText('');
  };
  return (
    <form onSubmit={add} className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
      <input required aria-label="What it should remember" maxLength={300} placeholder={forAll ? 'Always write amounts in USD' : 'End my emails with Kind regards'} value={text} onChange={(e) => setText(e.target.value)} className="input min-w-0 flex-1 basis-60" />
      <select aria-label="Where" value={feature} onChange={(e) => setFeature(e.target.value)} className="input w-auto">{Object.entries(AI_PLACES).filter(([k]) => forAll || k !== 'analysis').map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
      <button disabled={busy || !text.trim()} className="btn-secondary">Remember this</button>
    </form>
  );
}

// What the AI remembers, for one person or for everybody.
export default function Lessons({ lessons, forAll = false, canChange = true, busy, run }) {
  return (
    <Card title={forAll ? 'What it remembers for everybody' : 'What it remembers for you'} description={!forAll ? 'Only you see this' : canChange ? 'Everybody\'s texts and answers follow these' : 'Set by the management'} flush>
      {lessons.length ? <ul className="divide-y divide-line">{lessons.map((l) => <Lesson key={l._id} lesson={l} shared={forAll} busy={busy} run={run} canChange={canChange} />)}</ul>
        : <Empty title="Nothing yet">{forAll ? 'When three people want the same thing, it is suggested here.' : 'Tell it how you like your texts, or press the thumbs below an answer.'}</Empty>}
      {canChange && <AddLesson forAll={forAll} busy={busy} run={run} />}
    </Card>
  );
}
