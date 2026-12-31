'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LogOut, User } from 'lucide-react';
import { ROLE_LABELS } from '../lib/nav';
import CurrencyViewToggle from './CurrencyViewToggle';
import { Avatar } from './ui';

const SEES_MONEY = ['superadmin', 'operations_manager', 'admin', 'hr', 'accountant'];

// Who is signed in, and what belongs to that person rather than to a page.
export default function ProfileMenu({ user, onSignOut }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const row = 'flex h-11 w-full items-center gap-3 rounded-lg px-3 font-medium transition-colors hover:bg-canvas';
  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" aria-label={`${user.name}, your account`} aria-expanded={open} onClick={() => setOpen(!open)} className="block rounded-lg transition-opacity hover:opacity-80">
        <Avatar name={user.name} className="h-11 w-11 rounded-lg text-[13px] sm:h-10 sm:w-10" />
      </button>
      {open && (
        <section aria-label="Your account" className="menu absolute right-0 top-12 w-72 p-2">
          <div className="px-3 pb-3 pt-2">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-[13px] text-ink-3">{user.designation || ROLE_LABELS[user.role]}</p>
          </div>
          {SEES_MONEY.includes(user.role) && <div className="border-t border-line px-3 py-3"><span className="mb-1.5 block text-[13px] text-ink-3">Show money in</span><CurrencyViewToggle /></div>}
          <div className="border-t border-line pt-2">
            <Link href="/portal?tab=account" onClick={() => setOpen(false)} className={row}><User size={18} strokeWidth={1.75} className="text-ink-3" /> My account</Link>
            <button type="button" onClick={onSignOut} className={row}><LogOut size={18} strokeWidth={1.75} className="text-ink-3" /> Sign out</button>
          </div>
        </section>
      )}
    </div>
  );
}
