'use client';

import Link from 'next/link';
import { Camera, Sparkles } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { STAGES, growth, stageOf } from '../../lib/cards';
import { levelSeen } from '../../lib/cardSeen';
import { quickActions } from '../../lib/actions';
import { formatDay, localToday, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import MemberCard from './MemberCard';
import { Bar } from './Points';

function Me() {
  const { data: me } = useRecords(cardsAPI.today);
  if (!me) return <div className="min-h-[141px] flex-1 basis-72 sm:min-h-[230px]" />;
  const { missing, next } = growth(me);
  const before = levelSeen(me._id);
  const rose = before && me.level > before;
  return (
    <div className="flex min-w-0 flex-1 basis-72 items-center gap-4 sm:gap-7">
      <Link href="/cards?tab=me" aria-label="My card" className="-my-2 w-[112px] shrink-0 rounded-2xl sm:w-[176px]"><MemberCard person={me} tilt /></Link>
      <div className="min-w-0 max-w-sm flex-1">
        <p className="text-[13px] text-ink-3">{formatDay(localToday())}</p>
        <p className="mb-2.5 mt-0.5"><Link href="/cards?tab=me" className="underline-offset-4 hover:underline"><b className="text-[20px] font-semibold leading-7">{me.total}</b> <span className="ml-1 text-ink-2">{me.total === 1 ? 'point' : 'points'} this month</span></Link></p>
        <Bar value={me.total} most={100} />
        <p className="mt-2 text-[13px] text-ink-3">{STAGES[stageOf(me.level)][0]}, {plural(missing, 'point')} to level {me.level + 1}{next && me.level + 1 < next.level ? `. Your card changes at level ${next.level}.` : next ? ', and a new card.' : ''}</p>
        {rose && <Link href="/cards?tab=me" className="btn-primary btn-sm mr-2 mt-3"><Sparkles size={15} strokeWidth={1.75} /> You reached level {me.level}</Link>}
        {!me.art && <Link href="/cards?tab=me&add=1" className="btn-secondary btn-sm mt-3"><Camera size={15} strokeWidth={1.75} /> Add your face</Link>}
      </div>
    </div>
  );
}

// The top of every home page: your card this month, and what you add most often.
export default function HomeCard({ user, cards }) {
  const actions = quickActions(user);
  if (!cards && !actions.length) return null;
  return (
    <section aria-label="Your day" className="card mb-6 flex flex-wrap items-center gap-x-8 gap-y-4 p-4 sm:p-5">
      {cards ? <Me /> : <p className="flex-1 text-ink-2">{formatDay(localToday())}</p>}
      {actions.length > 0 && (
        <ul className="grid w-full grid-cols-2 gap-2 lg:w-[380px]" aria-label="Add something">
          {actions.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex h-12 items-center gap-2.5 rounded-lg bg-canvas px-3 font-medium transition-colors hover:bg-brand-tint hover:text-brand">
                <Icon size={17} strokeWidth={1.75} className="shrink-0 text-brand" aria-hidden="true" /> <span className="truncate">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
