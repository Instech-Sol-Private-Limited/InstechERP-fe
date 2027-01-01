'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { meetingsAPI } from '../../lib/api';
import { cityOf, clientTime, dayIn, timeIn } from '../../lib/meetings';
import { WEEKDAYS, errorText, formatDay, formatMonth, shiftMonth } from '../../lib/people';
import { IconButton } from '../ui';

// Every day of a month, with empty places before the first so that it starts on a Monday.
const daysOf = (month) => {
  const [year, number] = month.split('-').map(Number);
  const before = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [...Array(before).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
};

// First the day, then one of its free times. `value` is the moment it starts.
export default function TimePicker({ minutes, zone, clientZone, host, except, value, onChange }) {
  const [times, setTimes] = useState(null);
  const [failed, setFailed] = useState('');
  const [again, setAgain] = useState(0);
  const [day, setDay] = useState(null);
  const [month, setMonth] = useState(null);

  useEffect(() => {
    let wanted = true;
    setTimes(null);
    setFailed('');
    meetingsAPI.times({ minutes, except }).then((res) => wanted && setTimes(res.data.data)).catch((err) => wanted && setFailed(errorText(err, 'Could not load the free times.')));
    return () => {
      wanted = false;
    };
  }, [minutes, except, again]);

  const byDay = useMemo(() => {
    const days = new Map();
    (times || []).forEach((at) => days.set(dayIn(at, zone), [...(days.get(dayIn(at, zone)) || []), at]));
    return days;
  }, [times, zone]);
  const first = byDay.keys().next().value;
  const last = [...byDay.keys()].pop();
  const shownDay = day && byDay.has(day) ? day : first;
  const shownMonth = month || shownDay?.slice(0, 7);

  // With another length, the chosen time may not fit any more.
  useEffect(() => {
    if (times && value && !times.includes(value)) onChange('');
  }, [times]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2.5 font-medium text-bad">{failed} <button type="button" onClick={() => setAgain(again + 1)} className="underline">Try again</button></p>;
  if (!times) return <div role="status" aria-label="Loading the free times" className="h-80 animate-pulse rounded-lg bg-ink/5" />;
  if (!first) return <p className="rounded-lg bg-canvas px-4 py-6 text-center text-ink-2">{host} has no free time of {minutes} minutes in the coming weeks. Try a shorter meeting.</p>;
  return (
    <div className="rounded-lg border border-line-2">
      <div className="p-3">
        <div className="mb-1 flex items-center justify-between">
          <IconButton icon={ChevronLeft} label="Previous month" disabled={shownMonth <= first.slice(0, 7)} onClick={() => setMonth(shiftMonth(shownMonth, -1))} />
          <span className="font-semibold" aria-live="polite">{formatMonth(shownMonth)}</span>
          <IconButton icon={ChevronRight} label="Next month" disabled={shownMonth >= last.slice(0, 7)} onClick={() => setMonth(shiftMonth(shownMonth, 1))} />
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map(([id, name]) => <span key={id} className="py-1 text-[12px] text-ink-3" aria-hidden="true">{name}</span>)}
          {daysOf(shownMonth).map((d, i) => {
            if (!d) return <span key={`empty-${i}`} />;
            const free = byDay.has(d);
            const on = d === shownDay;
            return <button key={d} type="button" disabled={!free} aria-pressed={on} aria-label={`${formatDay(d)}${free ? '' : ', nothing free'}`} onClick={() => setDay(d)} className={`h-10 rounded-lg transition-colors ${on ? 'bg-brand font-semibold text-white' : free ? 'bg-brand-tint font-semibold text-brand hover:bg-brand/20' : 'text-ink-3/60'}`}>{Number(d.slice(8))}</button>;
          })}
        </div>
      </div>
      <div className="border-t border-line p-3">
        <p className="mb-2 flex flex-wrap justify-between gap-x-4"><span className="font-semibold">{formatDay(shownDay)}</span><span className="text-[13px] text-ink-3">{cityOf(zone)} time</span></p>
        <div role="group" aria-label={`Free times on ${formatDay(shownDay)}`} className={`grid max-h-56 gap-1.5 overflow-y-auto p-0.5 ${clientZone ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-4 sm:grid-cols-5'}`}>
          {byDay.get(shownDay).map((at) => {
            const on = at === value;
            return (
              <button key={at} type="button" aria-pressed={on} onClick={() => onChange(at)} className={`min-h-[44px] rounded-lg border px-2 py-1.5 font-medium transition-colors sm:min-h-[40px] ${on ? 'border-brand bg-brand text-white' : 'border-line-2 hover:border-brand hover:bg-brand-tint'}`}>
                {timeIn(at, zone)}
                {clientZone && <span className={`block text-[12px] ${on ? 'text-white/85' : 'text-ink-3'}`}>{clientTime(at, clientZone)}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
