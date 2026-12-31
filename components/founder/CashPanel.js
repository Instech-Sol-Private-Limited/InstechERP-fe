'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { founderAPI } from '../../lib/api';
import { useMoney } from '../../hooks/useMoney';
import { useRecords } from '../../hooks/useRecords';
import { NO_CHANGE, hasChange, outlook, weeksOf, withChanges } from '../../lib/founder';
import { formatDay, formatMonth, shiftMonth, shortDate } from '../../lib/people';
import { Field } from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Segmented, Stat, Stats } from '../ui';

const TICK = { fill: '#666B73', fontSize: 12 };
const [NOW, TRY] = ['#11734F', '#4F6DB0'];
const LATER = [[0, 'On time'], [2, '2'], [4, '4'], [8, '8']];
const monthOnly = (m) => formatMonth(m).split(' ')[0];

function Tip({ active, payload, money }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-[13px] shadow-float">
      <p className="mb-1 font-medium">{shortDate(point.day)}</p>
      <p className="text-ink-2">As it is now <span className="pl-3 font-medium text-ink">{money.short(point.now, 'PKR')}</span></p>
      {point.tried !== undefined && <p className="text-ink-2">With your changes <span className="pl-3 font-medium text-ink">{money.short(point.tried, 'PKR')}</span></p>}
    </div>
  );
}

function Chart({ points, money, tried }) {
  const values = points.flatMap((p) => [p.now, p.tried ?? p.now]);
  const months = points.filter((p, i) => !i || p.day.slice(0, 7) !== points[i - 1].day.slice(0, 7)).map((p) => p.day);
  return (
    <div>
      {tried && (
        <ul className="mb-3 flex flex-wrap gap-4 text-[13px] text-ink-2">
          {[[NOW, 'As it is now'], [TRY, 'With your changes']].map(([color, name]) => <li key={name} className="flex items-center gap-2"><span className="h-0.5 w-4" style={{ background: color }} /> {name}</li>)}
        </ul>
      )}
      <div role="img" aria-label="Money in the bank for the next six months. The months are listed below.">
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#E7E4DD" vertical={false} />
            <XAxis dataKey="day" ticks={months} tickFormatter={(d) => monthOnly(d.slice(0, 7)).slice(0, 3)} tick={TICK} axisLine={{ stroke: '#D3CFC5' }} tickLine={false} />
            <YAxis tick={TICK} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => money.axis(v, 'PKR')} />
            <Tooltip content={<Tip money={money} />} />
            {Math.min(...values) < 0 && <ReferenceLine y={0} stroke="#A9301F" strokeDasharray="4 4" />}
            <Area dataKey="now" stroke={NOW} strokeWidth={2} fill={NOW} fillOpacity={tried ? 0 : 0.08} isAnimationActive={false} />
            {tried && <Line dataKey="tried" stroke={TRY} strokeWidth={2.5} dot={false} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function TryOut({ data, change, set, money }) {
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(data.today.slice(0, 7), i)).map((m) => [m, formatMonth(m)]);
  const clients = [...new Set(data.events.filter((e) => e.client).map((e) => e.client))].sort();
  const number = (name, more = {}) => <input type="number" min={0} step="any" inputMode="decimal" className="input" value={change[name]} onChange={(e) => set({ [name]: e.target.value })} {...more} />;
  const average = data.normal.people ? Math.round(data.normal.salaries / data.normal.people / 1000) * 1000 : '';
  const lost = change.client ? data.events.filter((e) => e.client === change.client && e.state === 'planned').reduce((s, e) => s + e.amount, 0) : 0;
  return (
    <Card title="What if…" description="Nothing here is saved" action={hasChange(change) && <button type="button" onClick={() => set(NO_CHANGE)} className="link">Clear</button>}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="You hire (people)">{number('people', { step: 1, onChange: (e) => set({ people: e.target.value, ...(!change.salary && { salary: String(average) }) }) })}</Field>
          <Field label="Salary each (PKR)">{number('salary')}</Field>
          {Number(change.people) > 0 && <Field label="Starting in" className="col-span-2"><select className="input" value={change.hireFrom || months[1][0]} onChange={(e) => set({ hireFrom: e.target.value })}>{months.map(([m, text]) => <option key={m} value={m}>{text}</option>)}</select></Field>}
        </div>
        <Field label="A client leaves" hint={change.client ? (lost ? `${money.short(lost, 'PKR')} of planned payments is gone` : 'No payment is planned for new work with them, so nothing changes here') : undefined}>
          <select className="input" value={change.client} onChange={(e) => set({ client: e.target.value })}><option value="">Nobody</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </Field>
        <div>
          <p className="mb-1.5 text-[13px] text-ink-2">Clients pay later (weeks)</p>
          <Segmented label="Clients pay later, in weeks" items={LATER} value={change.weeks} onChange={(weeks) => set({ weeks })} />
        </div>
        <Field label="New work every month (PKR)" hint={data.normal.income ? `Clients paid ${money.short(data.normal.income, 'PKR')} a month on average in the last three months` : undefined}>{number('work')}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="One-time cost (PKR)">{number('cost')}</Field>
          <Field label="Paid in"><select className="input" value={change.costMonth || months[0][0]} onChange={(e) => set({ costMonth: e.target.value })}>{months.map(([m, text]) => <option key={m} value={m}>{text}</option>)}</select></Field>
        </div>
      </div>
    </Card>
  );
}

const lasts = (o) => (o.emptyOn ? `Until ${shortDate(o.emptyOn)}` : 'More than 6 months');

export default function CashPanel() {
  const { data, failed, load } = useRecords(founderAPI.cash);
  const [change, setChange] = useState(NO_CHANGE);
  const [open, setOpen] = useState(null);
  const money = useMoney(data?.rate);
  const tried = hasChange(change);
  const both = useMemo(() => {
    if (!data) return null;
    const start = data.start || 0;
    const now = outlook(start, data.events, data.today);
    const events = tried ? withChanges(data, change) : data.events;
    const then = tried ? outlook(start, events, data.today) : now;
    return { now, then, events, points: weeksOf(data).map((day) => ({ day, now: now.on(day), ...(tried && { tried: then.on(day) }) })) };
  }, [data, change, tried]);
  if (failed) return <LoadError what="the money ahead" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { now, then, events, points } = both;
  // Without a bank account nobody knows where it starts.
  const known = data.start !== null;
  const pkr = (n) => money.show(n, 'PKR', { round: true });
  const was = (same, text) => (tried && !same ? `${text} without your changes` : undefined);
  const inMonth = open ? events.filter((e) => e.day.startsWith(open)).sort((a, b) => a.day.localeCompare(b.day)) : [];
  return (
    <>
      {open && (
        <SidePanel title={formatMonth(open)} onClose={() => setOpen(null)}>
          <ul className="divide-y divide-line">
            {inMonth.map((e, i) => (
              <li key={`${e.day} ${e.name} ${i}`} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  {e.href ? <Link href={e.href} className="break-words font-medium underline-offset-4 hover:underline">{e.name}</Link> : <span className="font-medium">{e.name}</span>}
                  <p className="break-words text-[13px] text-ink-3">{[e.what, formatDay(e.day)].filter(Boolean).join(', ')}</p>
                  {e.late && <Badge tone="bad" dot>Late</Badge>}
                </div>
                <span className={`shrink-0 text-right font-medium ${e.amount > 0 ? 'text-brand' : ''}`}>{pkr(e.amount)}</span>
              </li>
            ))}
          </ul>
        </SidePanel>
      )}
      <PageHeader title="Cash ahead" description="Agreed work, bills, salaries and loans, plus the usual spending. New work is never assumed" />
      <div className="space-y-6">
        {data.gaps.length > 0 && (
          <Card title="Not complete yet" flush>
            <ul className="divide-y divide-line">{data.gaps.map((g) => <li key={g.text} className="relative flex items-center justify-between gap-4 px-5 py-3 hover:bg-canvas"><Link href={g.href} className="stretch">{g.text}</Link><span className="shrink-0 text-[13px] font-medium text-brand" aria-hidden="true">Open</span></li>)}</ul>
          </Card>
        )}
        <div className="grid items-start gap-6 xl:grid-cols-3">
          <div className="min-w-0 space-y-6 xl:col-span-2">
            <Stats columns={3}>
              <Stat label="In the bank now" value={known ? pkr(data.start) : 'Not known'} href="/accounts?tab=bank" />
              <Stat label="The money lasts" value={known ? lasts(then) : 'Not known'} tone={known && then.emptyOn ? 'bad' : undefined} note={known && was(now.emptyOn === then.emptyOn, lasts(now))} />
              <Stat label="Lowest point" value={known ? pkr(then.lowest.balance) : 'Not known'} tone={known && then.lowest.balance < 0 ? 'bad' : undefined} note={known && (was(now.lowest.balance === then.lowest.balance, money.short(now.lowest.balance, 'PKR')) || formatDay(then.lowest.day))} className="max-lg:col-span-2" />
            </Stats>
            <Card title={known ? 'Money in the bank' : 'How the money changes'} description={known ? 'The next six months' : 'The next six months, counted from zero until a bank account is added'}><Chart points={points} money={money} tried={tried} /></Card>
          </div>
          <TryOut data={data} change={change} set={(patch) => setChange((c) => ({ ...c, ...patch }))} money={money} />
        </div>
        <Card title="Month by month" description="Open a month to see what is in it" flush>
          <DataTable
            label="Month by month"
            rowKey={(r) => r.month}
            rows={then.months}
            empty={<Empty title="Nothing is planned yet">Payments, bills and salaries appear here.</Empty>}
            onOpen={(r) => setOpen(r.month)}
            columns={[
              { label: 'Month', cell: (r) => <span className="font-medium">{formatMonth(r.month)}</span> },
              { label: 'Comes in', right: true, cell: (r) => pkr(r.in) },
              { label: 'Goes out', right: true, cell: (r) => pkr(r.out) },
              { label: 'Left at the end', right: true, cell: (r) => <span className={`font-medium ${r.end < 0 ? 'text-bad' : 'text-ink'}`}>{pkr(r.end)}</span> },
            ]}
          />
        </Card>
        {data.undated.length > 0 && (
          <Card title="Agreed, but without a date" description="Not counted above. Plan the payments on the project, and they are" flush>
            <DataTable
              label="Payments without a date"
              rowKey={(r) => `${r.project} ${r.what} ${r.amount}`}
              rows={data.undated}
              columns={[
                { label: 'Project', cell: (r) => <><Link href={r.href} className="link">{r.project}</Link><span className="block text-[13px] text-ink-3">{r.client}</span></> },
                { label: 'What', cell: (r) => r.what },
                { label: 'Amount', right: true, cell: (r) => pkr(r.amount) },
              ]}
            />
          </Card>
        )}
      </div>
    </>
  );
}
