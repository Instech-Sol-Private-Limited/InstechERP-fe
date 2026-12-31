'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { avatarsAPI } from '../../lib/api';
import { SUITS } from '../../lib/avatars';
import { craftOf } from '../../lib/avatarStory';
import { useRecords } from '../../hooks/useRecords';
import { Head } from './Figure';

// On the home page: which suit this month, and how far the next one is.
export default function HomeAvatar() {
  const { data: me } = useRecords(avatarsAPI.today);
  if (!me) return null;
  const next = me.cut[me.suit];
  const chosen = me.look || me.picture;
  return (
    <section className="card group relative mb-6 flex items-center gap-4 p-3 pr-5 transition-colors hover:border-line-2">
      <Head look={me.look} picture={me.picture} className="h-14 w-14 rounded-lg" />
      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-8">
        <div className="min-w-0">
          <Link href="/avatars?tab=me" className="stretch font-semibold">{craftOf(me.craft).title}, level {me.level}</Link>
          <p className="text-[13px] text-ink-3">{!chosen ? 'Choose what your avatar looks like' : next ? `${SUITS[me.suit].name} suit, ${next - me.total} more points to ${SUITS[me.suit + 1].name}` : 'Mythic suit, the highest there is'}</p>
        </div>
        <div aria-hidden="true" className="mt-2 h-2 rounded-full bg-[#E1E5E3] sm:ml-auto sm:mt-0 sm:w-56 lg:w-72"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, me.total)}%` }} /></div>
      </div>
      <ArrowRight size={16} strokeWidth={1.75} className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </section>
  );
}
