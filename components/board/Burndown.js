'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dayText, daysBetween, hoursText } from '../../lib/delivery';
import { plural } from '../../lib/people';

const TICK = { fill: '#5F646D', fontSize: 12 };
const nextDay = (day, by) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86400000).toISOString().slice(0, 10);

function Tip({ active, payload, format }) {
  const p = active && payload?.[0]?.payload;
  if (!p) return null;
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-[13px] shadow-float">
      <p className="font-medium">{p.label}</p>
      {p.left !== null && <p className="text-ink-2">{format(p.left)} left</p>}
      <p className="text-ink-3">{format(p.ideal)} at an even pace</p>
    </div>
  );
}

// How much of the sprint is left on each day, next to an even pace. In hours when every task has an estimate, otherwise in tasks.
export default function Burndown({ sprint, tasks, today }) {
  const inHours = tasks.length > 0 && tasks.every((t) => t.estimateHours > 0);
  const size = (list) => list.reduce((s, t) => s + (inHours ? t.estimateHours : 1), 0);
  const total = size(tasks);
  const format = (n) => (inHours ? hoursText(n) : plural(Math.round(n * 10) / 10, 'task'));
  const last = sprint.endOn > today ? sprint.endOn : today;
  const planned = Math.max(daysBetween(sprint.startOn, sprint.endOn), 1);
  // It starts with everything, before the first day of work.
  const days = Array.from({ length: Math.min(daysBetween(sprint.startOn, last) + 2, 120) }, (_, i) => {
    const day = nextDay(sprint.startOn, i - 1);
    return {
      label: i ? dayText(day) : 'Start',
      left: day > today ? null : total - (i ? size(tasks.filter((t) => t.doneOn && t.doneOn <= day)) : 0),
      ideal: Math.max(total - (total / (planned + 1)) * i, 0),
    };
  });
  const left = size(tasks.filter((t) => t.status !== 'done'));
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2">
        <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-brand" aria-hidden="true" />{inHours ? 'Hours' : 'Tasks'} left</span>
        <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-[#9AA19E]" aria-hidden="true" />Even pace</span>
      </figcaption>
      <div role="img" aria-label={`${format(left)} of ${format(total)} left on ${dayText(today)}. The sprint ends on ${dayText(sprint.endOn)}.`}>
        <ResponsiveContainer width="100%" height={190}>
          <LineChart data={days} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#E4E8E6" vertical={false} />
            <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: '#CDD3D0' }} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
            <YAxis tick={TICK} axisLine={false} tickLine={false} width={34} allowDecimals={false} domain={[0, Math.max(total, 1)]} />
            <Tooltip cursor={{ stroke: '#CDD3D0' }} content={<Tip format={format} />} />
            <Line dataKey="ideal" stroke="#9AA19E" strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
            <Line dataKey="left" stroke="#0F6B47" strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
