'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { actionsFor } from '../lib/actions';

// Adds anything from any page, without looking for its page first.
export default function NewMenu({ user }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  const actions = useMemo(() => actionsFor(user), [user]);
  useEffect(() => {
    if (!open) return undefined;
    box.current.querySelector('ul a')?.focus();
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const links = [...box.current.querySelectorAll('ul a')];
      links[(links.indexOf(document.activeElement) + step + links.length) % links.length]?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={box} className="relative" onBlur={(e) => e.relatedTarget && !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={button} type="button" aria-label="New" aria-expanded={open} onClick={() => setOpen(!open)} className="btn h-11 w-11 bg-white/15 px-0 text-white hover:bg-white/25 sm:w-auto sm:px-4">
        <Plus size={16} strokeWidth={1.5} /> <span className="hidden sm:inline">New</span>
      </button>
      {open && (
        <ul aria-label="New" className="menu fixed inset-x-4 top-[72px] max-h-[70vh] overflow-y-auto p-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[52px] sm:w-64">
          {actions.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={() => setOpen(false)} className="flex h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors hover:bg-canvas">
                <Icon size={16} strokeWidth={1.5} className="shrink-0 text-ink-3" /> {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
