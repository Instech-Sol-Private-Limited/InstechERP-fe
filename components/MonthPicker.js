'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonth, shiftMonth, thisMonth } from '../lib/people';
import { IconButton } from './ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// One step back or forward, or any month from a small calendar.
export default function MonthPicker({ value, onChange, max }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  const [right, setRight] = useState(false); // opens to the left when there is no room
  const [year, setYear] = useState(Number(value.slice(0, 4)));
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
  const pick = (month) => {
    onChange(month);
    setOpen(false);
    button.current?.focus();
  };
  const now = thisMonth();
  return (
    <div ref={box} className="relative flex items-center gap-1" onBlur={(e) => e.relatedTarget && !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <IconButton icon={ChevronLeft} label="Previous month" onClick={() => onChange(shiftMonth(value, -1))} />
      <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Month: ${formatMonth(value)}`} onClick={() => { setYear(Number(value.slice(0, 4))); setRight(box.current.getBoundingClientRect().left + 300 > document.documentElement.clientWidth); setOpen(!open); }} className="btn-secondary min-w-[172px] justify-start px-3 max-sm:flex-1">
        <CalendarDays size={16} strokeWidth={1.75} className="text-ink-3" /> {formatMonth(value)}
      </button>
      <IconButton icon={ChevronRight} label="Next month" disabled={!!max && value >= max} onClick={() => onChange(shiftMonth(value, 1))} />
      {open && (
        <div role="dialog" aria-label="Choose a month" className={`menu absolute top-12 w-72 p-3 ${right ? 'right-0' : 'left-0'}`}>
          <div className="mb-2 flex items-center justify-between">
            <IconButton icon={ChevronLeft} label="Previous year" onClick={() => setYear(year - 1)} />
            <span className="font-semibold" aria-live="polite">{year}</span>
            <IconButton icon={ChevronRight} label="Next year" disabled={!!max && year >= Number(max.slice(0, 4))} onClick={() => setYear(year + 1)} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((name, i) => {
              const key = `${year}-${String(i + 1).padStart(2, '0')}`;
              return <button key={key} type="button" disabled={!!max && key > max} aria-pressed={key === value} aria-label={`${name} ${year}`} onClick={() => pick(key)} className={`h-11 rounded-lg font-medium transition-colors disabled:opacity-35 sm:h-10 ${key === value ? 'bg-brand text-white' : key === now ? 'bg-brand-tint text-brand' : 'hover:bg-canvas disabled:hover:bg-transparent'}`}>{name}</button>;
            })}
          </div>
          {value !== now && <button type="button" onClick={() => pick(now)} className="btn-quiet btn-sm mt-2 w-full">This month</button>}
        </div>
      )}
    </div>
  );
}
