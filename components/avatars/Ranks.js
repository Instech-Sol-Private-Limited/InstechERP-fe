'use client';

import { useState } from 'react';
import { avatarsAPI } from '../../lib/api';
import { RANKS, SUITS } from '../../lib/avatars';
import { CRAFTS } from '../../lib/avatarStory';
import { useRecords } from '../../hooks/useRecords';
import { LoadError, PageLoading, Segmented } from '../ui';
import { Figure, glow } from './Figure';

const SHOWN = ['theo', 'iris', 'smith', 'noor', 'omar', 'sage', 'rafe', 'amal'];

// The five ranks next to each other, in any suit.
export default function Ranks() {
  const { data, failed, load } = useRecords(avatarsAPI.rules);
  const [suit, setSuit] = useState(0);
  if (failed && !data) return <LoadError what="the ranks" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]"><Segmented label="Suit" value={suit} onChange={setSuit} items={SUITS.map((s, i) => [i, s.name])} /></div>
        <p className="text-ink-2">{suit ? `${SUITS[suit].about}. Opens at ${data.cut[suit - 1]} points in a month.` : `${SUITS[0].about}.`}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {RANKS.map((r, i) => (
          <li key={r.name} className="card overflow-hidden">
            <div style={glow(suit)}><Figure look={SHOWN[i]} rank={i} suit={suit} craft={data.craft} className="mx-auto max-w-[260px]" /></div>
            <div className="p-4"><h2 className="text-[16px] font-semibold">{r.name}</h2><p className="text-[13px] text-ink-3">{r.who}</p><p className="mt-2 text-ink-2">{r.wears} {r.counts}</p></div>
          </li>
        ))}
      </ul>
      <div className="pt-3">
        <h2 className="text-lg font-semibold">Every craft and its tool</h2>
        <p className="text-ink-3">The craft follows the designation</p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {Object.entries(CRAFTS).map(([id, craft], i) => (
          <li key={id} className={`card overflow-hidden ${id === data.craft ? 'ring-2 ring-brand' : ''}`}>
            <div className="px-2 pt-2" style={glow(suit)}><Figure look={SHOWN[i % 8]} rank={1} suit={suit} craft={id} /></div>
            <div className="p-3"><h3 className="font-semibold leading-5">{craft.title}</h3><p className="mt-0.5 text-[13px] text-ink-3">{craft.for}</p></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
