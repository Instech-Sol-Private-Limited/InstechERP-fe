'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS, canOpen, homeFor, navFor } from '../lib/nav';
import Brand from './Brand';
import ChoosePassword from './ChoosePassword';
import { approvalsAPI, mailAPI, requestsAPI, tasksAPI } from '../lib/api';
import { isPortalUser } from '../lib/roles';
import CommandSearch from './CommandSearch';
import CurrencyViewToggle from './CurrencyViewToggle';
import { Avatar, IconButton, LoadError, PageLoading } from './ui';
import NotificationBell from './NotificationBell';
import { useDialog } from './useDialog';

const SEES_MONEY = ['superadmin', 'operations_manager', 'admin', 'hr', 'accountant'];

// How much waits for this person, by menu item. Checked again on every page and after each answer.
function useWaiting(user, pathname) {
  const [waiting, setWaiting] = useState({});
  const signedIn = !!user && !user.mustChangePassword;
  const approves = signedIn && !isPortalUser(user);
  useEffect(() => {
    if (!signedIn) return undefined;
    const set = (href, count) => setWaiting((w) => ({ ...w, [href]: count }));
    const tasks = () => tasksAPI.count().then((res) => set('/tasks', res.data.data.open)).catch(() => {});
    const approvals = () => approves && approvalsAPI.count().then((res) => set('/dashboard/approvals', res.data.data.waiting)).catch(() => {});
    const mail = () => mailAPI.count().then((res) => set('/email', res.data.data.unread)).catch(() => {});
    const requests = () => requestsAPI.count().then(({ data: { data: n } }) => { set('/portal?tab=requests', n.mine); set('/hr?tab=asks', n.hr); set('/accounts?tab=asks', n.accounts); }).catch(() => {});
    tasks();
    approvals();
    requests();
    mail();
    window.addEventListener('requests-changed', requests);
    window.addEventListener('tasks-changed', tasks);
    window.addEventListener('approvals-changed', approvals);
    window.addEventListener('mail-changed', mail);
    return () => {
      window.removeEventListener('requests-changed', requests);
      window.removeEventListener('tasks-changed', tasks);
      window.removeEventListener('approvals-changed', approvals);
      window.removeEventListener('mail-changed', mail);
    };
  }, [signedIn, approves, pathname]);
  return waiting;
}

function useActiveHref(groups) {
  const pathname = usePathname();
  const tab = useSearchParams().get('tab');
  const items = groups.flatMap((g) => g.items);
  const exact = items.find((i) => i.href === `${pathname}?tab=${tab}`);
  if (exact) return exact.href;
  const plain = items.filter((i) => !i.href.includes('?') && (pathname === i.href || pathname.startsWith(`${i.href}/`)));
  // Without a tab in the address, the first section of the page is the one shown.
  return plain.sort((a, b) => b.href.length - a.href.length)[0]?.href || items.find((i) => i.href.split('?')[0] === pathname)?.href;
}

function NavLinks({ groups, activeHref, waiting, onNavigate }) {
  // The menu can be longer than the screen, so the open page is scrolled into view.
  const nav = useRef(null);
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [activeHref]);
  return (
    <nav ref={nav} aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((g, i) => (
        <div key={g.title || i}>
          {g.title && <p className="mb-1.5 px-3 text-xs text-paper/50">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ href, label, icon: Icon }) => {
              const active = href === activeHref;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-9 items-center gap-3 rounded-lg px-3 transition-colors focus-visible:ring-offset-ink ${active ? 'bg-white/10 font-medium text-paper' : 'text-paper/70 hover:bg-white/5 hover:text-paper'}`}
                  >
                    <Icon size={16} strokeWidth={1.5} className="shrink-0" />
                    {label}
                    {waiting[href] > 0 && <span className="ml-auto rounded-md bg-brand-light px-1.5 text-xs font-medium leading-5 text-ink">{waiting[href]}<span className="sr-only"> waiting</span></span>}
                    {active && !(waiting[href] > 0) && <span className="ml-auto h-2 w-2 rounded-[2px] bg-brand-bright" aria-hidden="true" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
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

// Employees mostly use a phone, so the first five sections stay within reach of a thumb. The menu has them all.
function BottomNav({ groups, activeHref, waiting }) {
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {groups.flatMap((g) => g.items).slice(0, 5).map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={href === activeHref ? 'page' : undefined} className={`relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs ${href === activeHref ? 'font-medium text-brand' : 'text-ink-3'}`}>
          <Icon size={18} strokeWidth={1.5} /> {label}
          {waiting[href] > 0 && <span className="absolute left-1/2 top-1.5 ml-1.5 rounded-md bg-brand px-1 text-[11px] font-medium leading-4 text-white">{waiting[href]}<span className="sr-only"> waiting</span></span>}
        </Link>
      ))}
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
              <IconButton icon={Menu} label="Open menu" onClick={() => setMenuOpen(true)} className="-ml-2 h-10 w-10 lg:hidden" />
              <Brand className="hidden sm:inline-flex lg:hidden" />
              <button type="button" onClick={() => setSearchOpen(true)} disabled={!user} className="hidden h-9 w-72 items-center gap-2.5 rounded-lg border border-line-2 bg-surface px-3 text-ink-3 transition-colors hover:border-ink-3 lg:flex">
                <Search size={16} strokeWidth={1.5} /> Search
                <kbd className="ml-auto rounded border border-line px-1.5 font-sans text-xs">Ctrl K</kbd>
              </button>
            </div>
            <div className="flex items-center gap-1">
              <IconButton icon={Search} label="Search" disabled={!user} onClick={() => setSearchOpen(true)} className="h-10 w-10 lg:hidden" />
              {user && <NotificationBell user={user} />}
              {SEES_MONEY.includes(role) && <CurrencyViewToggle />}
            </div>
          </div>
        </header>
        <main id="content" className={`mx-auto px-4 py-6 md:px-8 md:py-8 ${isEmployee ? 'max-w-5xl pb-24 lg:pb-8' : 'max-w-[1440px]'}`}>
          {allowed ? children : !loading && !user ? <LoadError what="your account" onRetry={retry} /> : <PageLoading />}
        </main>
      </div>
      {isEmployee && <BottomNav groups={groups} activeHref={activeHref} waiting={waiting} />}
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
