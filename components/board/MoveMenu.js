'use client';

import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

// Everything dragging does, without dragging. `items`: [{ label, dot, onSelect }], or a heading { title }.
export default function MoveMenu({ name, items, className = '' }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const choices = () => [...box.current.querySelectorAll('[data-to]')];
    choices()[0]?.focus();
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = choices();
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const choose = (item) => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
    item.onSelect();
  };
  return (
    <div ref={box} data-still className={`${open ? 'z-20' : 'z-[1]'} ${className}`} onBlur={(e) => e.relatedTarget && !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={button} type="button" data-move aria-label={`Move ${name}`} title="Move" aria-expanded={open} onClick={() => setOpen(!open)} className="btn-icon"><MoreHorizontal size={16} strokeWidth={1.75} /></button>
      {open && (
        <ul className="menu absolute right-0 top-10 max-h-80 w-56 overflow-y-auto p-1.5">
          {items.map((item) => (item.title ? <li key={`title-${item.title}`} className="px-2.5 pb-1 pt-1.5 text-[13px] text-ink-3">{item.title}</li> : (
            <li key={item.label}><button type="button" data-to onClick={() => choose(item)} className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left font-medium transition-colors hover:bg-canvas">{item.dot && <span className={`h-2 w-2 shrink-0 rounded-[2px] ${item.dot}`} aria-hidden="true" />}<span className="min-w-0 break-words">{item.label}</span></button></li>
          )))}
        </ul>
      )}
    </div>
  );
}
