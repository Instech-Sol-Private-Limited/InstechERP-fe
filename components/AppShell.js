'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowDownUp, ChevronDown, LogOut, Menu, Search, Sparkles, Star, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { WaitingProvider } from '../contexts/WaitingContext';
import { ROLE_LABELS, canOpen, homeFor, navFor } from '../lib/nav';
import { PicturesProvider } from '../contexts/PicturesContext';
import { ShellProvider } from '../contexts/ShellContext';
import Brand from './Brand';
import ChoosePassword from './ChoosePassword';
import SetUpTwoStep from './SetUpTwoStep';
import { approvalsAPI, bdAPI, forgetCopies, mailAPI, managementAPI, meetingsAPI, requestsAPI, tasksAPI } from '../lib/api';
import { pinnedPages, togglePin } from '../lib/pins';
import { LISTS, FOR_MANAGEMENT } from '../lib/data';
import { rememberPage } from '../lib/recent';
import { hasFullAccess, isPortalUser, movesData, runsAccounts, worksInBd } from '../lib/roles';
import { useAi } from '../hooks/useAi';
import { useCards } from '../hooks/useCards';
import { openAskAi } from '../lib/ai';
import AskAi from './ai/AskAi';
import DayPlan from './ai/DayPlan';
import CommandSearch from './CommandSearch';
import { Avatar, IconButton, LoadError, PageLoading } from './ui';
import HomeCard from './cards/HomeCard';
import NewMenu from './NewMenu';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import { useDialog } from './useDialog';

// How much waits for this person, by menu item. Checked again on every page and after each answer.
function useWaiting(user, pathname) {
  const [waiting, setWaiting] = useState({});
  const signedIn = !!user && !user.mustChangePassword && !user.mustSetUpTwoStep;
  const approves = signedIn && !isPortalUser(user);
  const sells = signedIn && (worksInBd(user) || runsAccounts(user));
  const founder = signedIn && user.role === 'superadmin';
  useEffect(() => {
    if (!signedIn) return undefined;
    const set = (href, count) => setWaiting((w) => ({ ...w, [href]: count }));
    const tasks = () => tasksAPI.count().then((res) => set('/tasks', res.data.data.open)).catch(() => {});
    const approvals = () => approves && approvalsAPI.count().then((res) => set('/dashboard/approvals', res.data.data.waiting)).catch(() => {});
    const mail = () => mailAPI.count().then((res) => set('/email', res.data.data.unread)).catch(() => {});
    const requests = () => requestsAPI.count().then(({ data: { data: n } }) => { set('/portal?tab=requests', n.mine); set('/hr?tab=asks', n.hr); set('/accounts?tab=asks', n.accounts); }).catch(() => {});
    const bd = () => sells && bdAPI.count().then(({ data: { data: n } }) => { set('/bd?tab=today', n.today); set('/accounts?tab=clients', n.confirm); set('/accounts?tab=connects', n.connects); }).catch(() => {});
    const reports = () => approves && managementAPI.count().then((res) => set('/management', res.data.data.waiting)).catch(() => {});
    const meetings = () => founder && meetingsAPI.count().then((res) => set('/meetings', res.data.data.waiting)).catch(() => {});
    meetings();
    tasks();
    reports();
    bd();
    approvals();
    requests();
    mail();
    window.addEventListener('requests-changed', requests);
    window.addEventListener('tasks-changed', tasks);
    window.addEventListener('approvals-changed', approvals);
    window.addEventListener('mail-changed', mail);
    window.addEventListener('approvals-changed', bd);
    window.addEventListener('approvals-changed', reports);
    window.addEventListener('approvals-changed', meetings);
    return () => {
      window.removeEventListener('requests-changed', requests);
      window.removeEventListener('tasks-changed', tasks);
      window.removeEventListener('approvals-changed', approvals);
      window.removeEventListener('mail-changed', mail);
      window.removeEventListener('approvals-changed', bd);
      window.removeEventListener('approvals-changed', reports);
      window.removeEventListener('approvals-changed', meetings);
    };
  }, [signedIn, approves, sells, founder, pathname]);
  return waiting;
}

function useActiveHref(groups) {
  const pathname = usePathname();
  const tab = useSearchParams().get('tab');
  const items = groups.flatMap((g) => g.items);
  // The BD results are one place in the menu, with sections inside.
  if (pathname === '/bd' && ['money', 'incentives', 'settings'].includes(tab) && !items.some((i) => i.href === `/bd?tab=${tab}`)) return '/bd?tab=month';
  const exact = items.find((i) => i.href === `${pathname}?tab=${tab}`);
  if (exact) return exact.href;
  const plain = items.filter((i) => !i.href.includes('?') && (pathname === i.href || pathname.startsWith(`${i.href}/`)));
  if (plain.length) return plain.sort((a, b) => b.href.length - a.href.length)[0].href;
  // Without a tab in the address, the page shows its overview or its first section.
  const sections = items.filter((i) => i.href.split('?')[0] === pathname);
  return (sections.find((i) => /tab=(overview|dashboard|today)$/.test(i.href)) || sections[0])?.href;
}

const Waiting = ({ count, className = '' }) => (count > 0 ? <span className={`${className.includes('absolute') ? '' : 'relative '}min-w-[20px] rounded-md px-1 text-center text-[11px] font-semibold leading-5 ${className}`}>{count > 99 ? '99+' : count}<span className="sr-only"> waiting</span></span> : null);
const sumOf = (group, waiting) => group.items.reduce((n, item) => n + (waiting[item.href] || 0), 0);

// A long department shows its first pages, and whatever is open, waiting or a shortcut. The others are one click away.
const LONG = 8;
const SHORT = 6;
function shortOf(items, activeHref, waiting, pins) {
  if (items.length <= LONG) return items;
  const short = items.filter((i, at) => at < SHORT || i.href === activeHref || waiting[i.href] > 0 || pins.includes(i.href));
  return items.length - short.length < 2 ? items : short;
}

const sideRow = (active) => `flex h-9 shrink-0 items-center gap-3 rounded-lg px-3 font-medium transition-colors ${active ? 'bg-white/[.14] text-white' : 'text-white/75 hover:bg-white/[.07] hover:text-white'}`;

// Every page has one place. A department opens under its name; the one with the open page is open from the start.
function Side({ groups, group, activeHref, waiting, home, pins }) {
  const nav = useRef(null);
  const [open, setOpen] = useState(group?.title);
  const [whole, setWhole] = useState({});
  useEffect(() => {
    setOpen(group?.title);
  }, [group?.title, activeHref]);
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeHref]);
  const pinned = pins.map((href) => groups.flatMap((g) => g.items).find((i) => i.href === href)).filter(Boolean);
  const count = (n) => <Waiting count={n} className="ml-auto bg-brand-light text-brand-dark" />;
  return (
    <nav ref={nav} aria-label="All pages" className="side sticky top-0 hidden h-screen flex-col gap-0.5 overflow-y-auto bg-brand-dark px-3 pb-6 text-white [scrollbar-width:none] lg:flex">
      <Link href={home} aria-label="Instech ERP, home" className="mb-2 flex h-16 shrink-0 items-center rounded-lg px-2"><Brand dark /></Link>
      {pinned.length > 0 && (
        <div className="mb-2 flex flex-col gap-0.5 border-b border-white/10 pb-2">
          {pinned.map((i) => <Link key={i.href} href={i.href} className={sideRow(false)}><Star size={16} strokeWidth={1.75} className="mx-px shrink-0 text-brand-light" /><span className="truncate">{i.label}</span>{count(waiting[i.href])}</Link>)}
        </div>
      )}
      {groups.map((g) => {
        const icon = <g.icon size={18} strokeWidth={1.75} className={`shrink-0 ${g === group ? 'text-brand-light' : ''}`} />;
        if (g.items.length === 1) {
          const [item] = g.items;
          return <Link key={g.title} href={item.href} aria-current={item.href === activeHref ? 'page' : undefined} className={sideRow(item.href === activeHref)}>{icon}<span className="truncate">{g.name}</span>{count(waiting[item.href])}</Link>;
        }
        const shown = open === g.title;
        const items = whole[g.title] ? g.items : shortOf(g.items, activeHref, waiting, pins);
        const more = g.items.length - items.length;
        return (
          <div key={g.title} className="flex flex-col">
            <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : g.title)} className={sideRow(false)}>
              {icon}
              <span className={`truncate ${g === group ? 'text-white' : ''}`}>{g.name}</span>
              {!shown && count(sumOf(g, waiting))}
              <ChevronDown size={14} strokeWidth={2} className={`shrink-0 opacity-60 transition-transform duration-200 ${shown ? 'rotate-180' : ''} ${!shown && sumOf(g, waiting) ? '' : 'ml-auto'}`} />
            </button>
            <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${shown ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <ul className={`min-h-0 overflow-hidden ${shown ? '' : 'invisible'}`}>
                {items.map((item) => (
                  <li key={item.href} className="py-px pl-[21px]">
                    <Link href={item.href} aria-current={item.href === activeHref ? 'page' : undefined} className={`flex h-[34px] items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors ${item.href === activeHref ? 'bg-white/[.14] text-white' : 'text-white/70 hover:bg-white/[.07] hover:text-white'}`}>
                      <span className="truncate">{item.tab}</span>
                      {count(waiting[item.href])}
                    </Link>
                  </li>
                ))}
                {(more > 0 || (whole[g.title] && g.items.length > LONG)) && (
                  <li className="py-px pl-[21px]">
                    <button type="button" onClick={() => setWhole((now) => ({ ...now, [g.title]: more > 0 }))} className="flex h-[34px] w-full items-center rounded-lg px-3 text-left text-[13px] font-medium text-brand-light transition-colors hover:bg-white/[.07]">{more > 0 ? `${more} more pages` : 'Show fewer'}</button>
                  </li>
                )}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

// On a phone: the other pages of the open department, without opening the menu.
function DepartmentTabs({ group, activeHref, waiting }) {
  const nav = useRef(null);
  useEffect(() => {
    nav.current.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [activeHref]);
  return (
    <nav ref={nav} aria-label={group.title} className="flex gap-5 overflow-x-auto border-b border-line bg-surface px-5 [scrollbar-width:none] lg:hidden">
      {group.items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === activeHref ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center gap-1.5 border-b-2 font-medium transition-colors ${item.href === activeHref ? 'border-brand text-brand' : 'border-transparent text-ink-2'}`}
        >
          {item.tab}
          <Waiting count={waiting[item.href]} className="bg-brand-tint text-brand" />
        </Link>
      ))}
    </nav>
  );
}

// On a phone: every page, by department.
function MobileMenu({ user, groups, activeHref, waiting, onSignOut, onClose }) {
  const ref = useDialog(onClose);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} className="fixed inset-0 z-50 overflow-y-auto bg-surface pb-8 animate-fade focus:outline-none lg:hidden">
      <div className="sticky top-0 z-[1] flex h-16 items-center justify-between bg-surface pl-5 pr-3">
        <Brand />
        <IconButton icon={X} label="Close menu" onClick={onClose} className="h-11 w-11" />
      </div>
      <nav aria-label="All pages" className="space-y-6 px-5 pt-2">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-1 flex items-center gap-2 text-base font-semibold"><g.icon size={18} strokeWidth={1.75} className="text-brand" /> {g.title}</h2>
            <ul className="-mx-2 grid grid-cols-2 gap-x-2">
              {g.items.map((item) => (
                <li key={item.href} className="min-w-0">
                  <Link href={item.href} onClick={onClose} aria-current={item.href === activeHref ? 'page' : undefined} className={`flex h-11 items-center gap-2 rounded-lg px-2 ${item.href === activeHref ? 'bg-brand-tint font-semibold text-brand' : 'text-ink-2'}`}>
                    <span className="truncate">{item.tab}</span>
                    <Waiting count={waiting[item.href]} className="ml-auto bg-brand text-white" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex items-center gap-3 border-t border-line pt-5">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-[13px] text-ink-3">{user.designation || ROLE_LABELS[user.role]}</p>
          </div>
          <button type="button" onClick={onSignOut} className="btn-secondary"><LogOut size={16} strokeWidth={1.75} /> Sign out</button>
        </div>
      </nav>
    </div>
  );
}

// What people open most stays within reach of a thumb. The menu has the rest.
const FIRST = ['Home', 'Approvals', 'Company', 'Projects', 'Accounts', 'People and HR', 'Attendance and leave', 'BD', 'Development', 'My team', 'My account'];
const FIRST_IN_PORTAL = ['Home', 'BD', 'Development', 'My account'];
function BottomNav({ user, groups, group, waiting, onMenu }) {
  const items = (isPortalUser(user) ? FIRST_IN_PORTAL : FIRST).map((title) => groups.find((g) => g.title === title)).filter(Boolean).slice(0, 4);
  const elsewhere = groups.reduce((n, g) => n + (items.includes(g) ? 0 : sumOf(g, waiting)), 0);
  const look = (active) => `relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[12px] font-medium leading-4 ${active ? 'text-brand' : 'text-ink-3'}`;
  const badge = (count) => <Waiting count={count} className="absolute left-1/2 top-0.5 ml-1 bg-brand text-white" />;
  return (
    <nav aria-label="Most used" className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-surface px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] lg:hidden">
      {items.map((g) => (
        <Link key={g.title} href={g.items[0].href} aria-current={g === group ? 'true' : undefined} className={look(g === group)}>
          <g.icon size={20} strokeWidth={1.75} /> <span className="max-w-full truncate">{g.name.replace('My account', 'Account').replace('Development', 'Dev').replace('Attendance and leave', 'Attendance')}</span>
          {badge(sumOf(g, waiting))}
        </Link>
      ))}
      <button type="button" onClick={onMenu} aria-label="All pages" className={look(!items.includes(group))}>
        <Menu size={20} strokeWidth={1.75} /> Menu
        {badge(elsewhere)}
      </button>
    </nav>
  );
}

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

function Shell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, logout, retry, updateUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pins, setPins] = useState([]);
  const cards = useCards(!!user && !user.mustChangePassword && !user.mustSetUpTwoStep);
  const groups = useMemo(() => navFor(user, cards), [user, cards]);
  const activeHref = useActiveHref(groups);
  const ai = useAi();
  const allowed = !!user && canOpen(user, pathname);
  const others = useWaiting(user, pathname);
  const waiting = useMemo(() => ({ ...others, '/cards?tab=confirm': cards.waiting }), [others, cards.waiting]);
  const group = groups.find((g) => g.items.some((i) => i.href === activeHref));
  const item = group?.items.find((i) => i.href === activeHref);
  const home = group?.title === 'Home' && group.items[0] === item;

  useEffect(() => {
    if (user) setPins(pinnedPages(user));
  }, [user]);

  useEffect(() => {
    if (user && allowed && activeHref) rememberPage(user, activeHref);
  }, [user, allowed, activeHref]);

  useEffect(() => {
    if (user && !allowed) router.replace(homeFor(user));
    if (!loading && !user && !localStorage.getItem('token')) router.replace('/login');
  }, [user, allowed, loading, router]);

  useEffect(() => {
    if (!user) return undefined;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('[role="dialog"]')) setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [user]);

  const signOut = () => {
    forgetCopies();
    logout();
    router.push('/login');
  };
  if (user?.mustChangePassword) return <ChoosePassword user={user} onDone={() => updateUser({ mustChangePassword: false })} onSignOut={signOut} />;
  if (user?.mustSetUpTwoStep) return <SetUpTwoStep onDone={() => updateUser({ mustSetUpTwoStep: false, twoStepOn: true })} onSignOut={signOut} />;

  const pinned = pins.includes(activeHref);
  const lists = movesData(user) && (hasFullAccess(user) || !LISTS[activeHref]?.split(',').every((l) => FOR_MANAGEMENT.includes(l))) && LISTS[activeHref];
  return (
    <PicturesProvider on={!!user}>
    <div className="lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <a href="#content" className="btn-primary fixed left-4 top-4 z-[80] -translate-y-20 focus:translate-y-0">Skip to content</a>
      {user ? <Side groups={groups} group={group} activeHref={activeHref} waiting={waiting} home={homeFor(user)} pins={pins} /> : <div className="hidden min-h-screen bg-brand-dark lg:block" />}
      {menuOpen && user && <MobileMenu user={user} groups={groups} activeHref={activeHref} waiting={waiting} onSignOut={signOut} onClose={() => setMenuOpen(false)} />}
      {searchOpen && user && <CommandSearch user={user} groups={groups} onClose={() => setSearchOpen(false)} />}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-5 md:px-8">
            <div className="group/title flex min-w-0 flex-1 items-center gap-1.5">
              <div className="min-w-0">
                {!home && group?.items.length > 1 && <p className="truncate text-[12px] leading-4 text-ink-3 max-lg:hidden">{group.title}</p>}
                {item && <h1 className="truncate text-[17px] font-semibold leading-6 md:text-[20px]">{home ? <><span className="max-sm:hidden">{greeting()}</span><span className="sm:hidden">Hello</span>, {user.name.split(' ')[0]}</> : item.label}</h1>}
              </div>
              {item && !home && (
                <button type="button" aria-pressed={pinned} aria-label={pinned ? 'Take this page out of my shortcuts' : 'Add this page to my shortcuts'} title={pinned ? 'Take out of my shortcuts' : 'Add to my shortcuts'} onClick={() => setPins(togglePin(user, activeHref))} className={`btn-icon hidden shrink-0 self-end lg:inline-flex ${pinned ? 'text-brand' : 'opacity-0 focus-visible:opacity-100 group-hover/title:opacity-100'}`}>
                  <Star size={16} strokeWidth={1.75} fill={pinned ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
            {lists && <Link href={`/data?set=${lists}`} aria-label="Import and export this list" title="Import and export this list" className="btn-icon hidden sm:inline-flex"><ArrowDownUp size={17} strokeWidth={1.75} /></Link>}
            <button type="button" aria-label="Find anything" onClick={() => setSearchOpen(true)} disabled={!user} className="flex h-11 w-11 shrink-0 items-center justify-center gap-2.5 rounded-lg text-ink-3 transition-colors hover:bg-ink/[.07] sm:h-10 md:w-64 md:justify-start md:bg-canvas md:px-3">
              <Search size={17} strokeWidth={1.75} className="shrink-0" /> <span className="hidden md:inline">Find anything</span>
              <kbd className="ml-auto hidden rounded border border-line-2 bg-surface px-1.5 font-sans text-[12px] leading-5 md:block">Ctrl K</kbd>
            </button>
            {ai?.ask && <button type="button" aria-label="Ask AI" onClick={() => openAskAi()} className="btn-secondary w-11 px-0 text-brand sm:w-auto sm:px-3.5"><Sparkles size={16} strokeWidth={1.75} /> <span className="hidden sm:inline">Ask AI</span></button>}
            {user && <NewMenu user={user} />}
            {user && <NotificationBell user={user} />}
            {user && <ProfileMenu user={user} onSignOut={signOut} />}
          </div>
        </header>
        {group?.items.length > 1 && <DepartmentTabs group={group} activeHref={activeHref} waiting={waiting} />}
        <main id="content" className="mx-auto max-w-[1440px] px-5 pb-28 pt-6 md:px-8 lg:pb-16">
          <ShellProvider value>
            {allowed ? <WaitingProvider value={waiting}><div key={activeHref} className="animate-fade">{home && <HomeCard user={user} cards={cards.on} />}{home && ai?.ask && <DayPlan key={user._id} groups={groups} why={ai.why} />}{children}</div></WaitingProvider> : !loading && !user && localStorage.getItem('token') ? <LoadError what="your account" onRetry={retry} /> : <PageLoading />}
          </ShellProvider>
        </main>
      </div>
      {user && <BottomNav user={user} groups={groups} group={group} waiting={waiting} onMenu={() => setMenuOpen(true)} />}
      {user && ai?.ask && <AskAi key={user._id} groups={groups} href={activeHref} title={item?.label || ''} why={ai.why} />}
    </div>
    </PicturesProvider>
  );
}

export default function AppShell({ children }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-[1440px] px-4 py-8 md:px-8"><PageLoading /></main>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
