'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Home, Inbox, ListChecks, LogOut, Mail, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { WaitingProvider } from '../contexts/WaitingContext';
import { ROLE_LABELS, canOpen, homeFor, navFor } from '../lib/nav';
import Brand from './Brand';
import ChoosePassword from './ChoosePassword';
import { approvalsAPI, bdAPI, mailAPI, requestsAPI, tasksAPI } from '../lib/api';
import { rememberPage } from '../lib/recent';
import { isPortalUser, runsAccounts, worksInBd } from '../lib/roles';
import CommandSearch from './CommandSearch';
import CurrencyViewToggle from './CurrencyViewToggle';
import { Avatar, IconButton, LoadError, PageLoading } from './ui';
import NewMenu from './NewMenu';
import NotificationBell from './NotificationBell';
import { useDialog } from './useDialog';

const SEES_MONEY = ['superadmin', 'operations_manager', 'admin', 'hr', 'accountant'];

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

const Waiting = ({ count, className = '' }) => (count > 0 ? <span className={`rounded-md bg-brand-light px-1.5 text-xs font-medium leading-5 text-ink ${className}`}>{count > 99 ? '99+' : count}<span className="sr-only"> waiting</span></span> : null);

function NavLink({ item, active, count, nested, onNavigate }) {
  const { href, label, icon: Icon } = item;
  return (
    <li>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={`flex h-10 items-center gap-3 rounded-lg px-3 transition-colors focus-visible:ring-offset-ink lg:h-9 ${active ? 'bg-white/10 font-medium text-paper' : 'text-paper/70 hover:bg-white/5 hover:text-paper'}`}
      >
        {!nested && <Icon size={16} strokeWidth={1.5} className="shrink-0" />}
        <span className="truncate">{label}</span>
        <Waiting count={count} className="ml-auto" />
        {active && !(count > 0) && <span className="ml-auto h-2 w-2 shrink-0 rounded-[2px] bg-brand-bright" aria-hidden="true" />}
      </Link>
    </li>
  );
}

// More links than this do not fit on a laptop, so the departments fold up.
const FITS = 15;

function NavLinks({ groups, activeHref, waiting, onNavigate }) {
  const nav = useRef(null);
  const departments = groups.filter((g) => g.title);
  const folds = groups.reduce((n, g) => n + g.items.length, 0) > FITS;
  const current = departments.find((g) => g.items.some((i) => i.href === activeHref))?.title;
  // The department of the open page is open. When there is only one, it always is at first.
  const [open, setOpen] = useState(current || (departments.length === 1 ? departments[0].title : null));
  useEffect(() => {
    if (current) setOpen(current);
  }, [current, activeHref]);
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [activeHref]);
  const link = (nested) => (item) => <NavLink key={item.href} item={item} nested={nested} active={item.href === activeHref} count={waiting[item.href]} onNavigate={onNavigate} />;
  return (
    <nav ref={nav} aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
      {groups.map((g, i) => {
        if (!g.title) return <ul key={g.items[0].href} className={`space-y-0.5 ${i ? '' : 'pb-3'}`}>{g.items.map(link(false))}</ul>;
        if (!folds) return <div key={g.title} className="pb-3"><p className="mb-1.5 px-3 text-[13px] text-paper/60">{g.title}</p><ul className="space-y-0.5">{g.items.map(link(false))}</ul></div>;
        const shown = open === g.title;
        const id = `menu-${g.title.replace(/\W+/g, '-')}`;
        return (
          <div key={g.title}>
            <button
              type="button"
              aria-expanded={shown}
              aria-controls={id}
              onClick={() => setOpen(shown ? null : g.title)}
              className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-white/5 hover:text-paper focus-visible:ring-offset-ink lg:h-9 ${shown || g.title === current ? 'text-paper' : 'text-paper/70'}`}
            >
              <g.icon size={16} strokeWidth={1.5} className="shrink-0" />
              <span className="truncate">{g.title}</span>
              {!shown && <Waiting count={g.items.reduce((n, item) => n + (waiting[item.href] || 0), 0)} className="ml-auto" />}
              <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" className={`shrink-0 text-paper/50 transition-transform ${shown ? 'rotate-180' : ''} ${!shown && g.items.some((item) => waiting[item.href] > 0) ? '' : 'ml-auto'}`} />
            </button>
            <ul id={id} hidden={!shown} className="mb-2 ml-5 mt-0.5 space-y-0.5 border-l border-white/10 pl-2">{g.items.map(link(true))}</ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarContent({ user, groups, activeHref, waiting, onNavigate, onSignOut, onClose }) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-3">
        <Link href={homeFor(user)} onClick={onNavigate} className="rounded-lg text-paper focus-visible:ring-offset-ink"><Brand /></Link>
        {onClose && <button type="button" aria-label="Close menu" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-paper/70 hover:text-paper"><X size={18} strokeWidth={1.5} /></button>}
      </div>
      <NavLinks groups={groups} activeHref={activeHref} waiting={waiting} onNavigate={onNavigate} />
      <div className="flex items-center gap-3 border-t border-white/10 p-4">
        <Avatar name={user.name} dark />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-paper">{user.name}</p>
          <p className="truncate text-[13px] text-paper/60">{user.designation || ROLE_LABELS[user.role]}</p>
        </div>
        <button type="button" aria-label="Sign out" title="Sign out" onClick={onSignOut} className="flex h-9 w-9 items-center justify-center rounded-lg text-paper/60 transition-colors hover:bg-white/5 hover:text-paper focus-visible:ring-offset-ink">
          <LogOut size={16} strokeWidth={1.5} />
        </button>
      </div>
    </>
  );
}

function MobileMenu({ onClose, ...props }) {
  const ref = useDialog(onClose);
  return (
    <div className="fixed inset-0 z-50 bg-ink/40 animate-fade lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} className="flex h-full w-72 flex-col bg-ink focus:outline-none">
        <SidebarContent {...props} onNavigate={onClose} onClose={onClose} />
      </div>
    </div>
  );
}

// What people open most stays within reach of a thumb. The menu has the rest.
function BottomNav({ user, groups, activeHref, waiting, onMenu }) {
  const portal = isPortalUser(user);
  const home = homeFor(user);
  const all = groups.flatMap((g) => g.items);
  const wanted = portal
    ? user.role === 'bd' ? ['/portal?tab=overview', '/bd?tab=today', '/bd?tab=log', '/delivery?tab=projects'] : ['/portal?tab=overview', user.role === 'employee' ? '/portal?tab=attendance' : '/portal?tab=work', '/portal?tab=leaves', '/portal?tab=requests']
    : ['/dashboard/approvals', '/tasks', '/email'];
  const icons = { '/dashboard/approvals': Inbox, '/tasks': ListChecks, '/email': Mail };
  const start = all.find((i) => i.href.split('?')[0] === home);
  const items = [...(portal || !start ? [] : [{ ...start, label: 'Home', icon: Home }]), ...wanted.map((href) => all.find((i) => i.href === href)).filter(Boolean).map((i) => ({ ...i, icon: icons[i.href] || i.icon }))];
  const elsewhere = all.reduce((n, i) => n + (items.some((x) => x.href === i.href) ? 0 : waiting[i.href] || 0), 0);
  const look = (active) => `relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs ${active ? 'font-medium text-brand' : 'text-ink-3'}`;
  const badge = (count) => count > 0 && <span className="absolute left-1/2 top-1.5 ml-1.5 rounded-md bg-brand px-1 text-[11px] font-medium leading-4 text-white">{count > 99 ? '99+' : count}<span className="sr-only"> waiting</span></span>;
  return (
    <nav aria-label="Most used" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={href === activeHref ? 'page' : undefined} className={look(href === activeHref)}>
          <Icon size={18} strokeWidth={1.5} /> {label}
          {badge(waiting[href])}
        </Link>
      ))}
      <button type="button" onClick={onMenu} aria-label="All pages" className={look(!items.some((i) => i.href === activeHref))}>
        <Menu size={18} strokeWidth={1.5} /> Menu
        {badge(elsewhere)}
      </button>
    </nav>
  );
}

function Shell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, logout, retry, updateUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const role = user?.role;
  const groups = useMemo(() => navFor(user), [user]);
  const activeHref = useActiveHref(groups);
  const allowed = !!user && canOpen(user, pathname);
  const isEmployee = isPortalUser(user);
  const waiting = useWaiting(user, pathname);
  const group = groups.find((g) => g.items.some((i) => i.href === activeHref));
  const place = group?.title || group?.items.find((i) => i.href === activeHref)?.label;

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
  const side = { user, groups, activeHref, waiting, onSignOut: signOut };

  return (
    <div className="lg:flex">
      <a href="#content" className="btn-primary fixed left-4 top-4 z-[80] -translate-y-20 focus:translate-y-0">Skip to content</a>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink lg:flex">{user && <SidebarContent {...side} />}</aside>
      {menuOpen && user && <MobileMenu {...side} onClose={() => setMenuOpen(false)} />}
      {searchOpen && <CommandSearch user={user} groups={groups} onClose={() => setSearchOpen(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-line bg-canvas">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 md:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <IconButton icon={Menu} label="Open menu" onClick={() => setMenuOpen(true)} className="-ml-2 hidden h-10 w-10 sm:inline-flex lg:hidden" />
              <p className="truncate font-medium lg:hidden">{place}</p>
              <button type="button" onClick={() => setSearchOpen(true)} disabled={!user} className="hidden h-9 w-72 items-center gap-2.5 rounded-lg border border-line-2 bg-surface px-3 text-ink-3 transition-colors hover:border-ink-3 lg:flex">
                <Search size={16} strokeWidth={1.5} /> Search
                <kbd className="ml-auto rounded border border-line px-1.5 font-sans text-xs">Ctrl K</kbd>
              </button>
            </div>
            <div className="flex items-center gap-1">
              <IconButton icon={Search} label="Search" disabled={!user} onClick={() => setSearchOpen(true)} className="h-10 w-10 lg:hidden" />
              {user && <NewMenu user={user} />}
              {user && <NotificationBell user={user} />}
              {SEES_MONEY.includes(role) && <CurrencyViewToggle />}
            </div>
          </div>
        </header>
        <main id="content" className={`mx-auto px-4 pb-24 pt-6 md:px-8 md:pt-8 lg:pb-8 ${isEmployee && pathname !== '/bd' ? 'max-w-5xl' : 'max-w-[1440px]'}`}>
          {allowed ? <WaitingProvider value={waiting}>{children}</WaitingProvider> : !loading && !user ? <LoadError what="your account" onRetry={retry} /> : <PageLoading />}
        </main>
      </div>
      {user && <BottomNav user={user} groups={groups} activeHref={activeHref} waiting={waiting} onMenu={() => setMenuOpen(true)} />}
    </div>
  );
}

export default function AppShell({ children }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-[1440px] px-4 py-8 md:px-8"><PageLoading /></main>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
