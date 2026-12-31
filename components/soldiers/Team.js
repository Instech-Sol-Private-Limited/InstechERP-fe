'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { soldiersAPI } from '../../lib/api';
import { PARTS, RANKS, SUITS } from '../../lib/soldiers';
import { plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import SidePanel from '../SidePanel';
import { Avatar, Card, Empty, LoadError, PageLoading, SearchInput } from '../ui';
import { Figure, glow } from './Figure';
import Thanks from './Thanks';

const suitName = (p) => (p.suit === null ? `Level ${p.level}` : `${SUITS[p.suit].name}, level ${p.level}`);

function Colleague({ p, onClose, onThank }) {
  return (
    <SidePanel
      onClose={onClose}
      label={p.name}
      title={<><h2 className="text-lg font-semibold leading-7">{p.name}</h2><p className="text-[13px] text-ink-3">{p.job || p.department || RANKS[p.rank].name}</p></>}
      footer={!p.me && <button type="button" onClick={onThank} className="btn-primary"><Heart size={17} strokeWidth={1.75} /> Say thanks</button>}
    >
      <div className="rounded-xl" style={glow(p.suit || 0)}><Figure look={p.look} picture={p.picture} rank={p.rank} suit={p.suit} className="mx-auto h-[380px] w-full" /></div>
      <p className="mt-4 text-[17px] font-semibold">{RANKS[p.rank].name}</p>
      <p className="text-ink-2">{suitName(p)}</p>
      {p.points && (
        <>
          <h3 className="mb-2 mt-6 font-semibold">{plural(p.total, 'point')} this month</h3>
          <dl className="divide-y divide-line">
            {PARTS.map(([name], i) => p.most[i] > 0 && <div key={name} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-2">{name}</dt><dd><b>{p.points[i]}</b> <span className="text-ink-3">of {p.most[i]}</span></dd></div>)}
          </dl>
          {!p.me && <p className="mt-3 text-[13px] text-ink-3">Only this person, their manager, HR and the management see the points.</p>}
        </>
      )}
    </SidePanel>
  );
}

// Everybody by rank, never by points.
export default function Team() {
  const { data, failed, load } = useRecords(soldiersAPI.team);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [thanks, setThanks] = useState(null);
  if (failed && !data) return <LoadError what="the team" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { goal } = data;
  const words = query.trim().toLowerCase();
  const people = data.people.filter((p) => `${p.name} ${p.job} ${p.department}`.toLowerCase().includes(words));
  const ranks = RANKS.map((r, i) => ({ ...r, people: people.filter((p) => p.rank === i) })).filter((r) => r.people.length).reverse();
  return (
    <div className="space-y-6">
      {open && <Colleague p={open} onClose={() => setOpen(null)} onThank={() => { setThanks(open); setOpen(null); }} />}
      {thanks && <Thanks to={thanks} onClose={() => setThanks(null)} />}
      <section className="card flex flex-wrap items-center gap-x-8 gap-y-3 p-5">
        <div className="min-w-0 flex-1 basis-64"><h2 className="font-semibold">Team goal of this week: {goal.count} finished tasks</h2><p className="text-[13px] text-ink-3">{goal.done >= goal.count ? `Reached. Everybody who helped gets ${plural(goal.points, 'point')}.` : `${goal.done} done so far. Everybody who helped gets ${plural(goal.points, 'point')}.`}</p></div>
        <div role="img" aria-label={`${goal.done} of ${goal.count}`} className="h-2.5 w-full rounded-full bg-[#E1E5E3] sm:w-72"><span className="block h-full rounded-full bg-brand" style={{ width: `${(goal.done / goal.count) * 100}%` }} /></div>
      </section>
      <SearchInput value={query} onChange={setQuery} placeholder="Search colleagues" />
      {!ranks.length && <div className="card"><Empty title={words ? 'Nobody matches your search' : 'Nobody takes part yet'} /></div>}
      {ranks.map((r) => (
        <Card key={r.name} title={r.name} description={r.who}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {r.people.map((p) => (
              <li key={p._id}>
                <button type="button" onClick={() => setOpen(p)} className="group block w-full rounded-xl border border-line p-2 text-left transition-colors hover:border-line-2 hover:bg-canvas">
                  <span className="relative block overflow-hidden rounded-lg" style={glow(p.suit || 0)}><Figure look={p.look} picture={p.picture} rank={p.rank} suit={p.suit} className="transition-transform duration-300 group-hover:scale-[1.04]" />{!p.look && !p.picture && <Avatar name={p.name} className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-xl text-[18px]" />}</span>
                  <span className="block px-1.5 pb-1 pt-2.5"><span className="block truncate font-semibold">{p.me ? 'You' : p.name}</span><span className="block truncate text-[13px] text-ink-3">{suitName(p)}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
