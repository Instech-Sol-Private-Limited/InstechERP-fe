'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { errorText } from '../../lib/people';
import { useAi } from '../../hooks/useAi';
import Feedback from './Feedback';

// A button that asks the AI one fixed thing, and the answer below it. `children(answer)` draws the answer.
export default function Ask({ feature = 'ask', label, again = 'Check again', busyLabel = 'Checking…', call, disabled, feedback = true, className = '', children }) {
  const ai = useAi();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [answer, setAnswer] = useState(null);
  if (!ai?.[feature]) return null;
  const ask = async () => {
    setBusy(true);
    setFailure('');
    try { setAnswer((await call()).data.data); } catch (err) { setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.')); }
    setBusy(false);
  };
  return (
    <div className={className}>
      <button type="button" disabled={busy || disabled} onClick={ask} className="btn-quiet btn-sm -ml-2 text-brand"><Sparkles size={15} strokeWidth={1.75} /> {busy ? busyLabel : answer ? again : label}</button>
      {failure && <p role="alert" className="mt-1 rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p>}
      {answer && !busy && <div role="status" className="mt-1 rounded-lg border border-line bg-canvas p-3">{children(answer)}{feedback && answer.use && <div className="mt-2"><Feedback key={answer.use} id={answer.use} why={ai.why} /></div>}</div>}
    </div>
  );
}
