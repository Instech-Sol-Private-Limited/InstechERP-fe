'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import SidePanel from '../SidePanel';
import { Empty, LoadError, PageLoading, SearchInput } from '../ui';
import MemberCard from './MemberCard';
import { Parts } from './Points';
import Thanks from './Thanks';

const card = (p) => <MemberCard name={p.name} job={p.job || p.department} level={p.level} tier={p.card} />;

function Colleague({ p, onClose, onThank }) {
  return (
    <SidePanel
      onClose={onClose}
      label={p.name}
      title={<h2 className="text-lg font-semibold leading-7">{p.me ? 'Your card' : p.name}</h2>}
      footer={!p.me && <button type="button" onClick={onThank} className="btn-primary"><Heart size={17} strokeWidth={1.75} /> Say thanks</button>}
    >
      {card(p)}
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
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {people.map((p) => (
          <li key={p._id}><button type="button" onClick={() => setOpen(p)} aria-label={`Open the card of ${p.name}`} className="block w-full rounded-2xl transition-transform duration-200 hover:-translate-y-0.5">{card(p)}</button></li>
        ))}
      </ul>
    </div>
  );
}
