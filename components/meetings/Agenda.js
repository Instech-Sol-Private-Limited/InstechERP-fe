'use client';

import { Ban, X } from 'lucide-react';
import { STATES, clientTime, cityOf, dayIn, minutesOf, spanIn, timeIn } from '../../lib/meetings';
import { formatDay } from '../../lib/people';
import { Badge, IconButton } from '../ui';

const MIDNIGHT = '00:00';
// "9 Jan, all day", "9 Jan to 12 Jan", or the hours.
function blockText(b, zone) {
  const [from, to] = [dayIn(b.start, zone), dayIn(new Date(b.end) - 1, zone)];
  if (timeIn(b.start, zone) === MIDNIGHT && timeIn(b.end, zone) === MIDNIGHT) return from === to ? 'All day' : `Until ${formatDay(to)}`;
  return from === to ? spanIn(b, zone) : `${timeIn(b.start, zone)} until ${formatDay(to)}, ${timeIn(b.end, zone)}`;
}

export function MeetingRow({ meeting: m, zone, founder, now, onOpen }) {
  const [state, tone] = STATES[m.status];
  const over = new Date(m.end) < new Date(now);
  const on = m.status === 'booked' && !over && new Date(m.start) <= new Date(now);
  const off = ['declined', 'cancelled'].includes(m.status);
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-start gap-4 px-5 py-3.5 text-left transition-colors hover:bg-canvas">
      <span className="w-[52px] shrink-0"><span className={`block font-semibold ${off ? 'text-ink-3 line-through' : ''}`}>{timeIn(m.start, zone)}</span><span className="block text-[13px] text-ink-3">{minutesOf(m)} min</span></span>
      <span className={`w-1 shrink-0 self-stretch rounded-full ${off ? 'bg-line-2' : m.status === 'asked' ? 'bg-[#D9A441]' : 'bg-brand-bright'}`} aria-hidden="true" />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="min-w-0 flex-1 basis-48">
          <span className="block break-words font-medium">{m.title}</span>
          <span className="block text-[13px] text-ink-3">{[m.clientName || (founder ? '' : 'Talk'), (founder || !m.mine) && m.by?.name && `booked by ${m.by.name}`].filter(Boolean).join(', ').replace(/^b/, 'B')}</span>
          {m.clientZone && !over && !off && <span className="block text-[13px] text-ink-3">{clientTime(m.start, m.clientZone)} in {cityOf(m.clientZone)}</span>}
        </span>
        {on ? <Badge tone="good" dot>Now</Badge> : (m.status !== 'booked' || !over) && <Badge tone={tone} dot>{state}</Badge>}
      </span>
    </button>
  );
}

// Meetings and blocked times, day by day.
export default function Agenda({ meetings, busy = [], data, onOpen, onUnblock, newest }) {
  const { zone, now, founder } = data;
  const today = dayIn(now, zone);
  const days = new Map();
  const add = (day, row) => days.set(day, [...(days.get(day) || []), row]);
  [...meetings.map((m) => ({ at: m.start, m })), ...busy.map((b) => ({ at: b.start, b }))].sort((a, b) => (newest ? -1 : 1) * a.at.localeCompare(b.at)).forEach((row) => {
    const day = dayIn(row.at, zone);
    add(!newest && day < today ? today : day, row);
  });
  return (
    <ol className="space-y-4">
      {[...days].map(([day, rows]) => (
        <li key={day} className="card overflow-hidden">
          <h2 className="border-b border-line bg-[#FAFBFA] px-5 py-2.5 font-semibold">{day === today && <span className="text-brand">Today, </span>}{formatDay(day)}</h2>
          <ul className="divide-y divide-line">
            {rows.map(({ m, b }) => (
              <li key={(m || b)._id}>
                {m ? <MeetingRow meeting={m} zone={zone} founder={founder} now={now} onOpen={() => onOpen(m._id)} /> : (
                  <div className="flex items-center gap-4 bg-canvas px-5 py-2.5 text-ink-2">
                    <span className="flex w-[52px] shrink-0"><Ban size={16} strokeWidth={1.75} className="text-ink-3" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1 break-words">Blocked{b.note && `: ${b.note}`}<span className="block text-[13px] text-ink-3">{blockText(b, zone)}</span></span>
                    <IconButton icon={X} label={`Open this time again${b.note ? `: ${b.note}` : ''}`} onClick={() => onUnblock(b._id)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
