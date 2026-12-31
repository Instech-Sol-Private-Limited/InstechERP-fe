'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { localToday, shiftMonth } from '../lib/people';
import { IconButton } from './ui';

export default function MonthPicker({ value, onChange, max }) {
  return (
    <div className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label="Previous month" onClick={() => onChange(shiftMonth(value, -1))} />
      <input type="month" aria-label="Month" value={value} max={max} onChange={(e) => onChange(e.target.value || localToday().slice(0, 7))} className="input h-10 w-44" />
      <IconButton icon={ChevronRight} label="Next month" disabled={!!max && value >= max} onClick={() => onChange(shiftMonth(value, 1))} />
    </div>
  );
}
