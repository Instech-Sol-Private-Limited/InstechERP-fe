'use client';

import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DataTable } from './ui';

// Checked for colour blindness and contrast on white; keep the order.
export const SERIES = { income: '#11734F', expenses: '#BF7E1E', payroll: '#4F6DB0' };
const TICK = { fill: '#666B73', fontSize: 12 };

function ChartTip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-[13px] shadow-float">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} /> {p.name}
          <span className="ml-auto pl-4 font-medium text-ink">{format(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

// `series`: [{ key, name, color, stack }]. `extra` adds columns to the table only.
export function MonthlyBars({ data, series, format, axis, height = 280, extra = [], label, first = 'Month' }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-[13px] text-ink-2">
          {series.length > 1 && series.map((s) => (
            <li key={s.key} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: s.color }} /> {s.name}</li>
          ))}
        </ul>
        <button type="button" onClick={() => setAsTable((v) => !v)} className="link text-[13px]">{asTable ? 'Show chart' : 'Show as table'}</button>
      </div>
      {asTable ? (
        <DataTable label={label} rowKey={(r) => r.name} rows={data} columns={[{ label: first, cell: (r) => r.name }, ...[...series, ...extra].map((s) => ({ label: s.name, right: true, cell: (r) => format(r[s.key]) }))]} />
      ) : (
        <div role="img" aria-label={label}>
          <ResponsiveContainer width="100%" height={height}>
            <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
              <CartesianGrid stroke="#E7E4DD" vertical={false} />
              <XAxis dataKey="name" tick={TICK} axisLine={{ stroke: '#D3CFC5' }} tickLine={false} />
              <YAxis tick={TICK} axisLine={false} tickLine={false} width={64} tickFormatter={axis} />
              <Tooltip cursor={{ fill: 'rgba(21,23,27,.04)' }} content={<ChartTip format={format} />} />
              {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={s.stack} maxBarSize={36} radius={s.stack && !s.top ? 0 : [4, 4, 0, 0]} stroke={s.stack ? '#fff' : undefined} strokeWidth={s.stack ? 1 : 0} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
