'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { STAGES, stageOf } from '../../lib/cards';
import { craftOf } from '../../lib/cardStory';
import { plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import SidePanel from '../SidePanel';
import { Empty, LoadError, PageLoading, SearchInput } from '../ui';
import LiveCard from './LiveCard';
import MemberCard from './MemberCard';
import { Parts } from './Points';
import Thanks from './Thanks';
import { serif } from './Words';

function Colleague({ p, onClose, onThank, onMove }) {
  return (
    <SidePanel
      onClose={onClose}
      label={p.name}
      title={<h2 className="text-lg font-semibold leading-7">{p.me ? 'Your card' : p.name}</h2>}
      footer={!p.me && <button type="button" onClick={onThank} className="btn-primary"><Heart size={17} strokeWidth={1.75} /> Say thanks</button>}
    >
      <div className="-mx-5 -mt-5 flex items-center justify-between gap-2 bg-brand-dark px-3 pb-5 pt-4">
        <button type="button" aria-label="Card before" onClick={() => onMove(-1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15"><ChevronLeft size={22} strokeWidth={1.75} /></button>
        <LiveCard key={p._id} person={p} className="max-w-[320px] animate-pop" />
        <button type="button" aria-label="Next card" onClick={() => onMove(1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15"><ChevronRight size={22} strokeWidth={1.75} /></button>
      </div>
      <p className={`${serif.className} mt-5 text-center text-[26px] leading-8`}>{craftOf(p.craft).title}</p>
      <p className="mt-1 text-center text-ink-2">{STAGES[stageOf(p.level)][0]}, level {p.level}</p>
      {p.points && (
        <>
          <h3 className="mb-4 mt-7 font-semibold">{plural(p.total, 'point')} this month</h3>
          <Parts points={p.points} most={p.most} className="space-y-4" />
          {!p.me && <p className="mt-5 text-[13px] text-ink-3">Only this person, their manager, HR and the management see the points.</p>}
        </>
      )}
    </SidePanel>
  );
}

// Everybody by name, never by points.
export default function Team() {
  const { data, failed, load } = useRecords(cardsAPI.team);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [part, setPart] = useState('');
  const [thanks, setThanks] = useState(null);
  if (failed && !data) return <LoadError what="the team" onRetry={load} />;
  if (!data) return <PageLoading />;
  const words = query.trim().toLowerCase();
  const departments = [...new Set(data.people.map((p) => p.department).filter(Boolean))].sort();
  const people = data.people.filter((p) => (!part || p.department === part) && `${p.name} ${p.job} ${p.department}`.toLowerCase().includes(words)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      {open && <Colleague p={open} onClose={() => setOpen(null)} onMove={(by) => { const at = people.findIndex((p) => p._id === open._id); setOpen(people[(at + by + people.length) % people.length]); }} onThank={() => { setThanks(open); setOpen(null); }} />}
      {thanks && <Thanks to={thanks} onClose={() => setThanks(null)} />}
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search a name or job" />
        {departments.length > 1 && (
          <div role="group" aria-label="Department" className="flex max-w-full gap-1.5 overflow-x-auto">
            {['', ...departments].map((d) => <button key={d} type="button" aria-pressed={part === d} onClick={() => setPart(d)} className={`h-10 shrink-0 rounded-lg px-3.5 text-[13px] font-semibold transition-colors ${part === d ? 'bg-brand text-white' : 'bg-surface text-ink-2 ring-1 ring-inset ring-line hover:bg-brand-tint hover:text-brand'}`}>{d || 'Everybody'}</button>)}
          </div>
        )}
      </div>
      {!people.length && <div className="card"><Empty title={words ? 'Nobody matches your search' : 'Nobody takes part yet'} /></div>}
      <ul className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {people.map((p, i) => (
          <li key={p._id} className="animate-rise [animation-fill-mode:both]" style={{ animationDelay: `${Math.min(i, 12) * 0.04}s` }}><button type="button" onClick={() => setOpen(p)} aria-label={`Open the card of ${p.name}`} className="block w-full rounded-2xl transition-transform duration-200 hover:-translate-y-1"><MemberCard person={p} tilt /></button></li>
        ))}
      </ul>
    </div>
  );
}
