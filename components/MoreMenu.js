'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';

// What is needed less often, behind one button. `items`: { label, href } or { label, onClick }; empty ones are left out.
// `up` is for the foot of a panel, where there is no room below.
export default function MoreMenu({ label, items, disabled, up }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  const list = items.filter(Boolean);
  useEffect(() => {
    if (!open) return undefined;
    box.current.querySelector('li a, li button')?.focus();
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = [...box.current.querySelectorAll('li a, li button')];
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (!list.length) return null;
  const row = 'flex h-11 w-full items-center rounded-lg px-3 text-left font-medium transition-colors hover:bg-canvas sm:h-10';
  return (
    <div ref={box} className="relative" onBlur={(e) => e.relatedTarget && !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={button} type="button" disabled={disabled} aria-label={`More for ${label}`} aria-expanded={open} onClick={() => setOpen(!open)} className="btn-quiet btn-sm"><MoreHorizontal size={16} strokeWidth={1.75} /> More</button>
      {open && (
        <ul className={`menu absolute w-56 p-1.5 ${up ? 'bottom-10 right-0' : 'left-0 top-10 max-sm:left-auto max-sm:right-0'}`}>
          {list.map(({ label: text, href, onClick }) => (
            <li key={text}>{href ? <Link href={href} className={row}>{text}</Link> : <button type="button" onClick={() => { setOpen(false); onClick(); }} className={row}>{text}</button>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
