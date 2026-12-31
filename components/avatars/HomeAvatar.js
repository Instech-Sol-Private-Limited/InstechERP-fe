'use client';

import Link from 'next/link';
import { avatarsAPI } from '../../lib/api';
import { SUITS } from '../../lib/avatars';
import { craftOf } from '../../lib/avatarStory';
import { quickActions } from '../../lib/actions';
import { formatDay, localToday } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { Figure, Head } from './Figure';

const LIGHT = { background: 'radial-gradient(closest-side at 50% 55%, #BFEAD5, rgba(111,227,177,.35) 55%, transparent)' };

function Me() {
  const { data: me } = useRecords(avatarsAPI.today);
  if (!me) return null;
  const next = me.cut[me.suit];
  const craft = craftOf(me.craft);
  const chosen = me.look || me.picture;
  const says = craft.says[new Date().getDate() % craft.says.length];
  return (
    <>
      <span className="absolute inset-y-0 left-0 flex w-[150px] items-end justify-center max-sm:hidden" style={LIGHT} aria-hidden="true">
        {me.picture ? <Head picture={me.picture} className="mb-auto mt-auto h-28 w-28 rounded-xl" /> : <Figure look={me.look} rank={me.rank} suit={me.suit} craft={me.craft} className="h-[168px] w-[118px] shrink-0" />}
      </span>
      <div className="relative min-w-0 flex-1 basis-72 sm:pl-[146px]">
        <div className="flex items-center gap-3">
          <Head look={me.look} picture={me.picture} className="h-11 w-11 rounded-lg sm:hidden" />
          <div className="min-w-0">
            <p className="text-[13px] text-white/70">{formatDay(localToday())}</p>
            <h2 className="text-[18px] font-semibold leading-6 text-white"><Link href="/avatars?tab=me" className="underline-offset-4 hover:underline">{craft.title}, level {me.level}</Link></h2>
          </div>
        </div>
        <p className="mt-1.5 text-white/80 max-sm:hidden">“{says}”</p>
        <div aria-hidden="true" className="mt-3 h-2 max-w-sm rounded-full bg-white/15"><span className="block h-full rounded-full bg-brand-light transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(2, next ? (me.total / next) * 100 : 100))}%` }} /></div>
        <p className="mt-1.5 text-[13px] text-white/70">{!chosen ? <Link href="/avatars?tab=me" className="font-medium text-brand-light underline-offset-4 hover:underline">Choose what your avatar looks like</Link> : next ? `${next - me.total} more points to the ${SUITS[me.suit + 1].name} suit` : 'Mythic suit, the highest there is'}</p>
      </div>
    </>
  );
}

// The top of every home page: who you are this month, and what you add most often.
export default function HomeAvatar({ user, avatars }) {
  const actions = quickActions(user);
  if (!avatars && !actions.length) return null;
  return (
    <section aria-label="Your day" className="relative mb-6 flex flex-wrap items-center gap-x-8 gap-y-4 overflow-hidden rounded-xl bg-brand-dark p-4 text-white sm:min-h-[172px] sm:p-5">
      {avatars ? <Me /> : <p className="flex-1 text-white/80">{formatDay(localToday())}</p>}
      {actions.length > 0 && (
        <ul className="side relative grid w-full grid-cols-2 gap-2 lg:w-[380px]" aria-label="Add something">
          {actions.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex h-12 items-center gap-2.5 rounded-lg bg-white/10 px-3 font-medium text-white transition-colors hover:bg-white/20 active:bg-white/25">
                <Icon size={17} strokeWidth={1.75} className="shrink-0 text-brand-light" aria-hidden="true" /> <span className="truncate">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
