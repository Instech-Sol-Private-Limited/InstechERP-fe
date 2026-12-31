'use client';

import Link from 'next/link';
import { cardsAPI } from '../../lib/api';
import { nextCard } from '../../lib/cards';
import { quickActions } from '../../lib/actions';
import { formatDay, localToday } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import MemberCard from './MemberCard';
import { Bar } from './Points';

function Me() {
  const { data: me } = useRecords(cardsAPI.today);
  if (!me) return <div className="min-h-[58px] flex-1 basis-72 sm:min-h-[146px]" />;
  return (
    <div className="flex min-w-0 flex-1 basis-72 items-center gap-6">
      <Link href="/cards?tab=me" aria-label="My card" className="w-[240px] shrink-0 rounded-2xl transition-transform duration-200 hover:-translate-y-0.5 max-sm:hidden"><MemberCard name={me.name} job={me.job} tier={me.card} /></Link>
      <div className="min-w-0 max-w-sm flex-1">
        <p className="text-[13px] text-ink-3">{formatDay(localToday())}</p>
        <p className="mb-2.5 mt-0.5"><Link href="/cards?tab=me" className="underline-offset-4 hover:underline"><b className="text-[20px] font-semibold leading-7">{me.total}</b> <span className="ml-1 text-ink-2">points this month</span></Link></p>
        <Bar value={me.total} most={100} />
        <p className="mt-2 text-[13px] text-ink-3">{nextCard(me)}</p>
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
