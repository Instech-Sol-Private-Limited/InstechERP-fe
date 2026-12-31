'use client';

import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { aiAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { useAi } from '../../hooks/useAi';
import Feedback from './Feedback';

const CHANGES = [['improve', 'Improve it'], ['shorter', 'Make it shorter'], ['formal', 'More formal'], ['simple', 'Simpler words'], ['fix', 'Fix mistakes']];

// Writes, changes or checks a text. Nothing changes until somebody presses "Use it". `text` is what is there now and `original`
// the message that is being answered; both can be functions. `onUse(text, draft)` puts the draft in and returns how to undo that,
// or nothing when it did not work. `form` says what else is filled in; then the wish can stay empty. With `corner` the closed
// button sits next to the label of the field.
export default function AiHelp({ feature, text = '', original = '', document: documentId, max, checks = null, chosen = null, blocked, onUse, form = '', corner = false, className = 'mt-1.5' }) {
  const ai = useAi();
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState('');
  const [answer, setAnswer] = useState(null); // { id, text, action, given }
  const [undo, setUndo] = useState(null);
  if (!ai?.[feature]) return null;
  const now = (v, asking) => String((typeof v === 'function' ? v(asking) : v) || '').trim();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`btn-quiet btn-sm text-brand ${corner ? 'absolute -right-2 -top-2 !h-8 !px-2' : `-ml-2 ${className}`}`}><Sparkles size={15} strokeWidth={1.75} /> AI help</button>;

  // "Try again" starts from the same text as before.
  const ask = async (action, again) => {
    setBusy(action);
    setFailure('');
    setUndo(null);
    const writes = ['write', 'answer'].includes(action);
    const given = again || (writes ? { original: now(original), wish, form: now(form) } : { text: now(action === 'check' ? checks : text, true) });
    try {
      const { text: result, use } = (await aiAPI.help({ feature, action, document: documentId, ...given })).data.data;
      setAnswer({ id: use, text: result, action, given });
    } catch (err) {
      setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.'));
    }
    setBusy('');
  };
  const use = () => {
    const back = onUse(answer.text, answer);
    if (!back) return;
    setAnswer(null);
    setUndo(() => back);
    setWish('');
  };
  const answers = !!now(original);
  const written = !!now(text);
  const known = !!now(form);
  const tooLong = answer && answer.action !== 'check' && max && answer.text.length > max;
  const chip = 'h-8 rounded-md border border-line-2 bg-surface px-2.5 text-[13px] hover:border-ink-3 disabled:opacity-60';
  return (
    <section aria-label="AI help" className={`rounded-lg border border-line bg-canvas p-3 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 font-semibold"><Sparkles size={15} strokeWidth={1.75} className="text-brand" /> AI help</p>
        <button type="button" aria-label="Close AI help" onClick={() => { setOpen(false); setAnswer(null); }} className="btn-icon -mr-1 h-8 w-8"><X size={15} strokeWidth={1.75} /></button>
      </div>
      {blocked ? <p className="mt-1 text-ink-2">{blocked}</p> : answer ? (
        <div className="mt-2 space-y-3">
          <div className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-3" role="status">{answer.text}</div>
          {tooLong && <p className="text-[13px] text-warn">This is longer than the {max} characters that fit here. Ask for something shorter.</p>}
          <div className="flex flex-wrap items-center gap-2">
            {answer.action !== 'check' && <button type="button" disabled={!!busy || !!tooLong} onClick={use} className="btn-primary btn-sm">{!documentId ? 'Use it' : answer.action === 'write' ? 'Put it at the cursor' : 'Replace the selected text'}</button>}
            <button type="button" disabled={!!busy} onClick={() => ask(answer.action, answer.action === 'check' ? null : answer.given)} className="btn-secondary btn-sm">{busy ? 'One moment…' : answer.action === 'check' ? 'Check again' : 'Try again'}</button>
            <button type="button" disabled={!!busy} onClick={() => setAnswer(null)} className="btn-quiet btn-sm">{answer.action === 'check' ? 'Back' : 'Ask something else'}</button>
          </div>
          <Feedback key={answer.id} id={answer.id} why={ai.why} />
          <p className="text-[13px] text-ink-3">{answer.action === 'check' ? 'This is not legal advice. The AI can miss things.' : 'Read it before you use it. The AI can be wrong.'}</p>
        </div>
      ) : (
        <div className="mt-2 space-y-3">
          {undo && <p className="flex items-center gap-3 text-brand">It is in the text now.<button type="button" onClick={() => { undo(); setUndo(null); }} className="link">Undo</button></p>}
          {chosen && <p className="line-clamp-2 text-[13px] text-ink-2">Selected: “{chosen}”</p>}
          {!chosen && (
            <div className="flex flex-col gap-2">
              <textarea aria-label="What the AI should write" rows={2} maxLength={2000} placeholder={answers ? 'What do you want to answer? You can leave this empty' : known ? 'What should it say? Leave this empty to use what is in the form' : 'What should it write? For example: ask for the missing invoice, by Friday'} value={wish} onChange={(e) => setWish(e.target.value)} className="input min-h-[64px]" />
              <button type="button" disabled={!!busy || (!answers && !known && !wish.trim())} onClick={() => ask(answers ? 'answer' : 'write')} className="btn-primary btn-sm self-start">{['write', 'answer'].includes(busy) ? 'Writing…' : answers ? 'Write an answer' : 'Write it'}</button>
            </div>
          )}
          {(written || checks) && (
            <div className="flex flex-wrap gap-1.5">
              {written && CHANGES.map(([key, label]) => <button key={key} type="button" disabled={!!busy} onClick={() => ask(key)} className={chip}>{busy === key ? 'One moment…' : label}</button>)}
              {documentId && !chosen && <p className="text-[13px] text-ink-3">To change a part of the text, select it first.</p>}
              {checks && <button type="button" disabled={!!busy} onClick={() => ask('check')} className={chip}>{busy === 'check' ? 'Reading…' : 'Check the whole document'}</button>}
            </div>
          )}
        </div>
      )}
      {failure && <p role="alert" className="mt-2 rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p>}
    </section>
  );
}
