'use client';

import { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { inText, rivalOf, taleOf } from '../../lib/cardStory';
import { formatMonth, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { LoadError, PageLoading } from '../ui';
import { Scene } from './LiveCard';
import Opening from './Opening';
import { Bar } from './Points';
import RivalCard from './RivalCard';
import { serif } from './Words';

const SCENERY = [1, 2, 3, 4, 6]; // each chapter plays in a richer landscape

// The tale of the month. The points of the month open one chapter after the other.
function Tale({ me }) {
  const { name, parts } = taleOf(me.today, me.craft);
  const open = Math.min(me.month.suit, parts.length - 1);
  const [at, setAt] = useState(open);
  const locked = at > open;
  const missing = locked ? me.cut[at - 1] - me.month.total : 0;
  return (
    <section className="card grid overflow-hidden md:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <div className="relative">
        <Scene person={me} scenery={SCENERY[at]} className={`aspect-[72/76] w-full transition duration-500 max-md:aspect-[4/3] ${locked ? 'opacity-60 grayscale' : ''}`} />
        {locked && <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface shadow-float"><Lock size={22} strokeWidth={1.75} /></span></span>}
      </div>
      <div className="flex flex-col p-5 sm:p-8">
        <p className="text-[13px] text-ink-3">The tale of {formatMonth(me.today.slice(0, 7)).split(' ')[0]}</p>
        <h2 className={`${serif.className} mt-1 text-[28px] leading-9 sm:text-[34px] sm:leading-[42px]`}>{name}</h2>
        <div key={at} className="min-h-[150px] flex-1 animate-rise pt-4" aria-live="polite">
          {locked ? (
            <>
              <p className="text-[17px] font-semibold leading-8">This chapter opens at {me.cut[at - 1]} points</p>
              <p className="mb-4 text-ink-2">{plural(missing, 'point')} to go. You have {me.month.total} this month.</p>
              <div className="max-w-sm"><Bar value={me.month.total} most={me.cut[at - 1]} /></div>
            </>
          ) : <p className="max-w-[56ch] text-[17px] leading-8 text-ink-2">{parts[at]}</p>}
        </div>
        <div className="mt-6 flex items-center gap-2">
          <button type="button" aria-label="Chapter before" disabled={!at} onClick={() => setAt(at - 1)} className="btn-icon border border-line-2 disabled:opacity-40"><ChevronLeft size={18} strokeWidth={1.75} /></button>
          <ol className="flex gap-1.5">
            {parts.map((_, i) => (
              <li key={i}><button type="button" aria-label={`Chapter ${i + 1}${i > open ? ', closed' : ''}`} aria-current={i === at ? 'step' : undefined} onClick={() => setAt(i)} className={`flex h-10 w-10 items-center justify-center rounded-lg font-semibold transition-colors ${i === at ? 'bg-brand text-white' : i <= open ? 'bg-brand-tint text-brand' : 'bg-canvas text-ink-3'}`}>{i > open ? <Lock size={14} strokeWidth={2} /> : i + 1}</button></li>
            ))}
          </ol>
          <button type="button" aria-label="Next chapter" disabled={at === parts.length - 1} onClick={() => setAt(at + 1)} className="btn-icon border border-line-2 disabled:opacity-40"><ChevronRight size={18} strokeWidth={1.75} /></button>
        </div>
      </div>
    </section>
  );
}

// The team goal of the week, as somebody to beat.
function Rival({ me }) {
  const rival = rivalOf(me.today);
  const { count, done, points } = me.team;
  const beaten = done >= count;
  return (
    <section className="card grid items-center gap-x-10 gap-y-5 p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_260px]">
      <div className="max-md:order-2">
        <p className="text-[13px] text-ink-3">The rival of this week</p>
        <h2 className={`${serif.className} mt-1 text-[28px] leading-9 sm:text-[34px] sm:leading-[42px]`}>{rival.name}</h2>
        <p className="mt-3 max-w-[56ch] text-[17px] leading-8 text-ink-2">{beaten ? rival.beaten : rival.about}</p>
        {!beaten && <p className={`${serif.className} mt-4 inline-block rounded-xl rounded-bl-none bg-ink px-4 py-2.5 text-[18px] leading-7 text-white`}>{rival.says}</p>}
        <div className="mt-7 max-w-md">
          <div className="mb-2 flex items-baseline justify-between gap-4"><p className="font-semibold">{beaten ? 'Beaten by the whole team' : `${plural(count - done, 'task')} until it falls`}</p><p className="shrink-0 text-[13px] text-ink-3">{done} of {count} finished</p></div>
          <Bar value={done} most={count} />
          <p className="mt-2.5 text-[13px] text-ink-3">{beaten ? `Everybody gets ${plural(points, 'extra point')}. A new rival comes on Monday.` : `Every finished task of the team counts. Beat it by Sunday and everybody gets ${plural(points, 'extra point')}.`}</p>
        </div>
      </div>
      <div className="mx-auto w-[220px] md:w-full"><RivalCard rival={rival} beaten={beaten} /></div>
    </section>
  );
}

export default function Story() {
  const { data: me, failed, load } = useRecords(cardsAPI.me);
  const [opening, setOpening] = useState(false);
  if (failed && !me) return <LoadError what="the story" onRetry={load} />;
  if (!me) return <PageLoading />;
  return (
    <div className="space-y-6">
      {opening && <Opening me={{ ...me, art: me.art || {} }} onClose={() => setOpening(false)} />}
      <Tale me={me} />
      <Rival me={me} />
      <button type="button" onClick={() => setOpening(true)} className="btn-secondary"><BookOpen size={17} strokeWidth={1.75} /> Hear the story from the beginning</button>
    </div>
  );
}
