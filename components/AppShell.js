'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { WaitingProvider } from '../contexts/WaitingContext';
import { ROLE_LABELS, canOpen, homeFor, navFor } from '../lib/nav';
import { PicturesProvider } from '../contexts/PicturesContext';
import { ShellProvider } from '../contexts/ShellContext';
import Brand, { Mark } from './Brand';
import ChoosePassword from './ChoosePassword';
import { approvalsAPI, bdAPI, mailAPI, requestsAPI, tasksAPI } from '../lib/api';
import { formatDay, localToday } from '../lib/people';
import { rememberPage } from '../lib/recent';
import { isPortalUser, runsAccounts, worksInBd } from '../lib/roles';
import CommandSearch from './CommandSearch';
import { Avatar, IconButton, LoadError, PageLoading } from './ui';
import NewMenu from './NewMenu';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import { useDialog } from './useDialog';

// How much waits for this person, by menu item. Checked again on every page and after each answer.
function useWaiting(user, pathname) {
  const [waiting, setWaiting] = useState({});
  const signedIn = !!user && !user.mustChangePassword;
  const approves = signedIn && !isPortalUser(user);
  const sells = signedIn && (worksInBd(user) || runsAccounts(user));
  useEffect(() => {
    if (!signedIn) return undefined;
    const set = (href, count) => setWaiting((w) => ({ ...w, [href]: count }));
    const tasks = () => tasksAPI.count().then((res) => set('/tasks', res.data.data.open)).catch(() => {});
    const approvals = () => approves && approvalsAPI.count().then((res) => set('/dashboard/approvals', res.data.data.waiting)).catch(() => {});
    const mail = () => mailAPI.count().then((res) => set('/email', res.data.data.unread)).catch(() => {});
    const requests = () => requestsAPI.count().then(({ data: { data: n } }) => { set('/portal?tab=requests', n.mine); set('/hr?tab=asks', n.hr); set('/accounts?tab=asks', n.accounts); }).catch(() => {});
    const bd = () => sells && bdAPI.count().then(({ data: { data: n } }) => { set('/bd?tab=today', n.today); set('/accounts?tab=clients', n.confirm); set('/accounts?tab=connects', n.connects); }).catch(() => {});
    tasks();
    bd();
    approvals();
    requests();
    mail();
    window.addEventListener('requests-changed', requests);
    window.addEventListener('tasks-changed', tasks);
    window.addEventListener('approvals-changed', approvals);
    window.addEventListener('mail-changed', mail);
    window.addEventListener('approvals-changed', bd);
    return () => {
      window.removeEventListener('requests-changed', requests);
      window.removeEventListener('tasks-changed', tasks);
      window.removeEventListener('approvals-changed', approvals);
      window.removeEventListener('mail-changed', mail);
      window.removeEventListener('approvals-changed', bd);
    };
  }, [signedIn, approves, sells, pathname]);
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

const Waiting = ({ count, className = '' }) => (count > 0 ? <span className={`min-w-[20px] rounded-md px-1 text-center text-[12px] font-semibold leading-5 ${className}`}>{count > 99 ? '99+' : count}<span className="sr-only"> waiting</span></span> : null);
const sumOf = (group, waiting) => group.items.reduce((n, item) => n + (waiting[item.href] || 0), 0);

// One place for each department. Its pages are the tabs above the page.
function Rail({ groups, group, waiting, home }) {
  const nav = useRef(null);
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [group]);
  return (
    <nav ref={nav} aria-label="Departments" className="sticky top-0 hidden h-screen flex-col gap-1 overflow-y-auto border-r border-line px-2 py-3 [scrollbar-width:none] lg:flex">
      <Link href={home} aria-label="Instech ERP, home" className="mb-1 flex h-12 shrink-0 items-center justify-center rounded-lg text-ink"><Mark /></Link>
      {groups.map((g) => (
        <Link
          key={g.title}
          href={g.items[0].href}
          title={g.title}
          aria-current={g === group ? 'true' : undefined}
          className={`relative flex h-[60px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl text-[13px] font-medium leading-4 transition-[background-color,color,transform] active:scale-[.97] ${g === group ? 'bg-dept text-white' : 'text-ink-2 hover:bg-canvas hover:text-ink'}`}
        >
          <g.icon size={20} strokeWidth={1.75} />
          {g.name}
          <Waiting count={sumOf(g, waiting)} className="absolute right-3 top-1 bg-ink text-white" />
        </Link>
      ))}
    </nav>
  );
}

// The pages of the open department.
function DepartmentTabs({ group, activeHref, waiting }) {
  const nav = useRef(null);
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [activeHref]);
  return (
    <nav ref={nav} aria-label={group.title} className="-mx-3 flex min-w-0 max-w-full gap-1 overflow-x-auto px-0.5 pt-1 [scrollbar-width:none]">
      {group.items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === activeHref ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center gap-2 rounded-t-xl px-3.5 font-medium transition-colors ${item.href === activeHref ? 'bg-white text-ink' : 'hover:bg-white/15'}`}
        >
          {item.tab}
          <Waiting count={waiting[item.href]} className={item.href === activeHref ? 'bg-dept text-white' : 'bg-white text-ink'} />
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
            <h2 className="mb-1.5 flex items-center gap-2 text-base"><span className="h-3 w-3 rounded" style={{ backgroundColor: g.colour }} aria-hidden="true" /> {g.title}</h2>
            <ul className="-mx-2 grid grid-cols-2 gap-x-2">
              {g.items.map((item) => (
                <li key={item.href} className="min-w-0">
                  <Link href={item.href} onClick={onClose} aria-current={item.href === activeHref ? 'page' : undefined} className={`flex h-11 items-center gap-2 rounded-lg px-2 ${item.href === activeHref ? 'bg-canvas font-semibold' : 'text-ink-2'}`}>
                    <span className="truncate">{item.tab}</span>
                    <Waiting count={waiting[item.href]} className="ml-auto bg-ink text-white" />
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
            <p className="truncate text-[14px] text-ink-3">{user.designation || ROLE_LABELS[user.role]}</p>
          </div>
          <button type="button" onClick={onSignOut} className="btn-secondary"><LogOut size={16} strokeWidth={1.75} /> Sign out</button>
        </div>
      </nav>
    </div>
  );
}

// What people open most stays within reach of a thumb. The menu has the rest.
const FIRST = ['Home', 'Approvals', 'BD', 'Development', 'My account', 'Projects', 'Accounts', 'People and HR'];
function BottomNav({ groups, group, waiting, onMenu }) {
  const items = FIRST.map((title) => groups.find((g) => g.title === title)).filter(Boolean).slice(0, 4);
  const elsewhere = groups.reduce((n, g) => n + (items.includes(g) ? 0 : sumOf(g, waiting)), 0);
  const look = (active) => `relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[12px] font-medium leading-4 ${active ? 'bg-dept text-white' : 'text-ink-2'}`;
  const badge = (count) => <Waiting count={count} className="absolute left-1/2 top-0.5 ml-1 bg-ink text-white" />;
  return (
    <nav aria-label="Most used" className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-surface px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] lg:hidden">
      {items.map((g) => (
        <Link key={g.title} href={g.items[0].href} aria-current={g === group ? 'true' : undefined} className={look(g === group)}>
          <g.icon size={20} strokeWidth={1.75} /> <span className="max-w-full truncate">{g.name.replace('My account', 'Account').replace('Development', 'Dev')}</span>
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
  const groups = useMemo(() => navFor(user), [user]);
  const activeHref = useActiveHref(groups);
  const allowed = !!user && canOpen(user, pathname);
  const waiting = useWaiting(user, pathname);
  const group = groups.find((g) => g.items.some((i) => i.href === activeHref));
  const item = group?.items.find((i) => i.href === activeHref);
  const home = group?.title === 'Home' && group.items[0] === item;
  // PageHeader puts the buttons of a page in this element, and says when a page has its own title.
  const [slot, setSlot] = useState(null);
  const [inside, setInside] = useState(false);
  const shell = useMemo(() => ({ slot, home, setInside }), [slot, home]);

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
    logout();
    router.push('/login');
  };
  if (user?.mustChangePassword) return <ChoosePassword user={user} onDone={() => updateUser({ mustChangePassword: false })} onSignOut={signOut} />;

  const tabs = group?.items.length > 1;
  const named = !inside && !home && item;
  return (
    <PicturesProvider on={!!user}>
    <div className="lg:grid lg:grid-cols-[104px_minmax(0,1fr)]" style={group && { '--dept': group.colour, '--dept-tint': group.tint }}>
      <a href="#content" className="btn-primary fixed left-4 top-4 z-[80] -translate-y-20 focus:translate-y-0">Skip to content</a>
      {user ? <Rail groups={groups} group={group} waiting={waiting} home={homeFor(user)} /> : <div className="hidden lg:block" />}
      {menuOpen && user && <MobileMenu user={user} groups={groups} activeHref={activeHref} waiting={waiting} onSignOut={signOut} onClose={() => setMenuOpen(false)} />}
      {searchOpen && <CommandSearch user={user} groups={groups} onClose={() => setSearchOpen(false)} />}

      <div className="min-w-0">
        <header className="band bg-dept px-5 text-white transition-colors duration-200 md:px-8 xl:px-11">
          <div className="flex items-center gap-2 py-3.5 sm:gap-2.5">
            <button type="button" onClick={() => setSearchOpen(true)} disabled={!user} className="flex h-11 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl bg-white/15 px-3.5 font-medium transition-colors hover:bg-white/25">
              <Search size={18} strokeWidth={1.75} className="shrink-0" /> <span className="truncate">Find anything<span className="hidden sm:inline">, or add something</span></span>
              <kbd className="ml-auto hidden font-sans text-[14px] text-white/85 sm:block">Ctrl K</kbd>
            </button>
            <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
              {user && <NewMenu user={user} />}
              {user && <NotificationBell user={user} />}
              {user && <ProfileMenu user={user} onSignOut={signOut} />}
            </div>
          </div>
          {home && <div className="pb-5 pt-3"><h1 className="text-[28px] leading-tight text-white md:text-[38px]">{greeting()}, {user.name.split(' ')[0]}</h1><p className="mt-1.5">{formatDay(localToday())}</p></div>}
          {named && tabs && <h1 className="sr-only">{item.label}</h1>}
          <div className={`flex gap-x-6 gap-y-2 md:flex-row ${tabs ? 'flex-col-reverse md:flex-wrap-reverse md:items-start' : 'flex-col pb-5 pt-3 md:items-end md:justify-between'}`}>
            {named && !tabs && <h1 className="text-[28px] leading-tight text-white md:text-[38px]">{item.label}</h1>}
            {tabs && <DepartmentTabs group={group} activeHref={activeHref} waiting={waiting} />}
            <div ref={setSlot} className={`flex shrink-0 flex-wrap items-center gap-2 empty:hidden ${tabs ? 'md:ml-auto md:pb-2' : ''}`} />
          </div>
        </header>
        <main id="content" className="max-w-[1420px] px-5 pb-28 pt-7 md:px-8 lg:pb-16 xl:px-11">
          <ShellProvider value={shell}>
            {allowed ? <WaitingProvider value={waiting}>{children}</WaitingProvider> : !loading && !user ? <LoadError what="your account" onRetry={retry} /> : <PageLoading />}
          </ShellProvider>
        </main>
      </div>
      {user && <BottomNav groups={groups} group={group} waiting={waiting} onMenu={() => setMenuOpen(true)} />}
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
