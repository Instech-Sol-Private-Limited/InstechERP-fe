'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Sparkles } from 'lucide-react';
import { aiAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { IconButton } from '../ui';
import Feedback from './Feedback';

const hour = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

// "Plan my day" on the home page: what matters most today. It is made when somebody asks for it and stays until tomorrow.
export default function DayPlan({ groups, why }) {
  const [plan, setPlan] = useState(undefined); // undefined while loading, null when there is none yet
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const pages = useMemo(() => groups.flatMap((g) => g.items.map((i) => ({ href: i.href, label: `${g.name}: ${i.label}` }))), [groups]);
  useEffect(() => {
    let here = true;
    aiAPI.brief().then((res) => here && setPlan(res.data.data)).catch(() => here && setPlan(null));
    return () => { here = false; };
  }, []);
  const make = async () => {
    setBusy(true);
    setFailure('');
    try {
      setPlan((await aiAPI.makeBrief(pages)).data.data);
    } catch (err) {
      setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.'));
    }
    setBusy(false);
  };
  if (plan === undefined) return null;
  const problem = failure && <p role="alert" className="mt-2 font-medium text-bad">{failure}</p>;
  if (!plan) {
    return (
      <section aria-label="Plan my day" className="card mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-ink-2">{busy ? <span role="status">Reading your tasks, dates and requests…</span> : 'Not sure where to start? See what matters most today.'}</p>
          {problem}
        </div>
        <button type="button" disabled={busy} onClick={make} className="btn-secondary"><Sparkles size={16} strokeWidth={1.75} className={`text-brand ${busy ? 'animate-pulse' : ''}`} /> Plan my day</button>
      </section>
    );
  }
  return (
    <section aria-label="Plan for today" aria-busy={busy} className="card mb-6 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold"><Sparkles size={17} strokeWidth={1.75} className={`text-brand ${busy ? 'animate-pulse' : ''}`} /> Plan for today</h2>
        <span className="-mr-2 flex items-center gap-1 text-[13px] text-ink-3">{busy ? 'Reading again…' : `Made at ${hour(plan.at)}`}<IconButton icon={RotateCcw} label="Make a new plan" disabled={busy} onClick={make} /></span>
      </div>
      {plan.points.length ? (
        <ol className="mt-3 space-y-3">
          {plan.points.map((p, i) => (
            <li key={p.title} className="flex gap-3">
              <span aria-hidden="true" className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-[13px] font-semibold text-brand">{i + 1}</span>
              <div className="min-w-0">
                {p.page ? <Link href={p.page} className="font-medium underline-offset-4 hover:underline">{p.title}</Link> : <p className="font-medium">{p.title}</p>}
                <p className="text-ink-2">{p.why}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="mt-2 text-ink-2">Nothing is urgent today.</p>}
      {problem}
      <div className="mt-3"><Feedback id={plan.use} why={why} /></div>
    </section>
  );
}
