'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { STAGES, stageOf } from '../../lib/cards';
import { plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import SidePanel from '../SidePanel';
import { Empty, LoadError, PageLoading, SearchInput } from '../ui';
import MemberCard from './MemberCard';
import { Parts } from './Points';
import Thanks from './Thanks';

const card = (p) => <MemberCard person={p} />;

function Colleague({ p, onClose, onThank }) {
  return (
    <SidePanel
      onClose={onClose}
      label={p.name}
      title={<h2 className="text-lg font-semibold leading-7">{p.me ? 'Your card' : p.name}</h2>}
      footer={!p.me && <button type="button" onClick={onThank} className="btn-primary"><Heart size={17} strokeWidth={1.75} /> Say thanks</button>}
    >
      <div className="mx-auto max-w-[320px]">{card(p)}</div>
      <p className="mt-4 text-center text-ink-2">{STAGES[stageOf(p.level)][0]}, level {p.level}</p>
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
  const [thanks, setThanks] = useState(null);
  if (failed && !data) return <LoadError what="the team" onRetry={load} />;
  if (!data) return <PageLoading />;
  const words = query.trim().toLowerCase();
  const people = data.people.filter((p) => `${p.name} ${p.job} ${p.department}`.toLowerCase().includes(words)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      {open && <Colleague p={open} onClose={() => setOpen(null)} onThank={() => { setThanks(open); setOpen(null); }} />}
      {thanks && <Thanks to={thanks} onClose={() => setThanks(null)} />}
      <SearchInput value={query} onChange={setQuery} placeholder="Search a name, job or department" />
      {!people.length && <div className="card"><Empty title={words ? 'Nobody matches your search' : 'Nobody takes part yet'} /></div>}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {people.map((p) => (
          <li key={p._id}><button type="button" onClick={() => setOpen(p)} aria-label={`Open the card of ${p.name}`} className="block w-full rounded-2xl transition-transform duration-200 hover:-translate-y-1">{card(p)}</button></li>
        ))}
      </ul>
    </div>
  );
}
