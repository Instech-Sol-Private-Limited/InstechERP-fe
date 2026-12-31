'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { aiAPI } from '../../lib/api';
import { errorText } from '../../lib/people';

// Whether an answer was good, and what to remember. This is what the next answers learn from.
export default function Feedback({ id, why, forAll = false }) {
  const [good, setGood] = useState(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const say = async (data, done) => {
    try {
      await aiAPI.use(id, data);
      done?.();
    } catch (err) {
      toast.error(errorText(err, 'Could not save that'));
    }
  };
  const remember = () => say({ note: note.trim() }, () => { setSaved(true); setNote(''); });
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <span className="mr-1 text-[13px] text-ink-3">{good === true ? 'Good to know' : 'Was this good?'}</span>
        <button type="button" aria-label="Good" aria-pressed={good === true} onClick={() => { setGood(true); say({ good: true }); }} className={`btn-icon h-8 w-8 ${good === true ? 'bg-brand-tint text-brand' : ''}`}><ThumbsUp size={15} strokeWidth={1.5} /></button>
        <button type="button" aria-label="Not good" aria-pressed={good === false} onClick={() => { setGood(false); say({ good: false, why: reason }); }} className={`btn-icon h-8 w-8 ${good === false ? 'bg-bad-tint text-bad' : ''}`}><ThumbsDown size={15} strokeWidth={1.5} /></button>
      </div>
      {good === false && (
        <>
          <div role="group" aria-label="What was wrong" className="flex flex-wrap gap-1.5">
            {why.map((w) => <button key={w.key} type="button" aria-pressed={reason === w.key} onClick={() => { setReason(w.key); say({ good: false, why: w.key }); }} className={`h-8 rounded-md border px-2.5 text-[13px] ${reason === w.key ? 'border-brand bg-brand-tint text-brand' : 'border-line-2 bg-surface hover:border-ink-3'}`}>{w.label}</button>)}
          </div>
          {saved ? <p className="text-[13px] text-brand">It will remember that{forAll ? '' : ' for you'}.</p> : (
            <div className="flex gap-2">
              <input aria-label="What it should remember" placeholder="What should it remember next time?" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (note.trim()) remember(); } }} className="input h-9" />
              <button type="button" disabled={!note.trim()} onClick={remember} className="btn-secondary btn-sm h-9 shrink-0">Remember</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
