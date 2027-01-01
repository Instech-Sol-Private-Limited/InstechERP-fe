'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Lock, Printer } from 'lucide-react';
import { balanceAPI } from '../../lib/api';
import { lastDayOf, readable } from '../../lib/accounts';
import { usePageExport } from '../../hooks/usePageExport';
import { formatMoney } from '../../lib/currency';
import { localToday, shortDate, thisMonth } from '../../lib/people';
import MonthPicker from '../MonthPicker';
import Printable, { printAs } from '../Printable';
import { Card, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');
const GROUPS = [['short', 'Within a year'], ['long', 'Longer than a year']];
const total = (list) => list.reduce((s, l) => s + l.amount, 0);
const change = (now, before) => (now === before ? 'Same as the month before' : `${pkr(Math.abs(now - before))} ${now > before ? 'more' : 'less'} than the month before`);
// Lines without an amount now or a month ago say nothing.
const visible = (lines, before) => lines.map((l) => ({ ...l, before: before.find((b) => b.key === l.key)?.amount || 0 })).filter((l) => l.amount || l.before);
const equity = (s) => [['Put in by the owners', s.putIn], ['Taken out by the owners', -s.takenOut], ['Earned and kept in the company', s.kept]].filter(([, n], i) => n || i === 2);

const COLUMNS = 'grid grid-cols-[1fr_auto] gap-4 sm:grid-cols-[1fr_130px_130px]';
function Amounts({ now, before, strong }) {
  return (
    <>
      <span className={`whitespace-nowrap text-right ${strong ? 'font-semibold' : 'font-medium'} ${now < 0 ? 'text-bad' : ''}`}>{pkr(now)}</span>
      <span className="hidden whitespace-nowrap text-right font-normal text-ink-3 sm:block">{pkr(before)}</span>
    </>
  );
}

function Line({ line }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${COLUMNS} w-full items-center px-5 py-3 text-left transition-colors hover:bg-canvas focus-visible:ring-inset`}>
        <span className="flex min-w-0 items-center gap-2"><ChevronDown size={16} strokeWidth={1.75} className={`shrink-0 text-ink-3 transition-transform ${open ? '' : '-rotate-90'}`} />{line.label}</span>
        <Amounts now={line.amount} before={line.before} />
      </button>
      {open && (
        <div className="bg-canvas px-5 py-3 pl-11 text-[13px]">
          <ul className="space-y-2">
            {/* eslint-disable-next-line react/no-array-index-key */}
            {line.rows.map((r, i) => <li key={i} className="flex items-baseline justify-between gap-4"><span className="min-w-0 break-words">{r.label}{r.detail && <span className="text-ink-3">, {readable(r.detail)}</span>}</span><span className="shrink-0">{pkr(r.amount)}</span></li>)}
            {!line.rows.length && <li className="text-ink-3">Nothing on this day</li>}
          </ul>
          <Link href={line.href} className="link mt-3 inline-flex items-center gap-1">Open the records <ArrowRight size={14} strokeWidth={1.75} /></Link>
        </div>
      )}
    </li>
  );
}

function Side({ title, lines, sum, before, empty, columns }) {
  return (
    <Card title={title} flush>
      <div className={`${COLUMNS} hidden border-b border-line bg-[#FAFBFA] px-5 py-2 text-[13px] text-ink-3 sm:grid`}><span /><span className="text-right">{columns[0]}</span><span className="text-right">{columns[1]}</span></div>
      {!lines.length && <p className="px-5 py-6 text-ink-3">{empty}</p>}
      {GROUPS.map(([key, label]) => {
        const mine = lines.filter((l) => l.group === key);
        return mine.length > 0 && (
          <div key={key} className="border-b border-line">
            <h3 className="px-5 pb-1 pt-4 text-[13px] font-medium text-ink-3">{label}</h3>
            <ul>{mine.map((l) => <Line key={l.key} line={l} />)}</ul>
          </div>
        );
      })}
      <div className={`${COLUMNS} px-5 py-4 text-[16px]`}><span className="font-semibold">Total</span><Amounts strong now={sum} before={before} /></div>
    </Card>
  );
}

function Paper({ sheet: s, before, company }) {
  const row = (label, now, was, strong) => <tr key={label} className={strong ? 'border-t border-ink font-medium' : 'border-b border-line'}><td className="py-1.5">{label}</td><td className="py-1.5 text-right">{pkr(now)}</td><td className="py-1.5 text-right text-ink-2">{pkr(was)}</td></tr>;
  const part = (title, name, sum) => (
    <tbody className="break-inside-avoid">
      <tr><th colSpan={3} scope="colgroup" className="pb-1 pt-5 text-left text-base font-medium">{title}</th></tr>
      {visible(s[name], before[name]).map((l) => row(l.label, l.amount, l.before))}
      {row(`Total ${title.toLowerCase()}`, s[sum], before[sum], true)}
    </tbody>
  );
  const was = equity(before);
  return (
    <article className="text-sm text-ink">
      <header className="flex items-start justify-between gap-6">
        <div><p className="text-base font-medium">{company?.name}</p><p className="whitespace-pre-line text-ink-2">{company?.address}</p></div>
        <div className="text-right"><h1 className="text-2xl">Balance sheet</h1><p>{shortDate(s.on)}</p></div>
      </header>
      <table className="mt-6 w-full">
        <thead><tr className="text-[13px] text-ink-3"><th scope="col" className="text-left font-normal">In Pakistani rupees</th><th scope="col" className="w-32 text-right font-normal">{shortDate(s.on)}</th><th scope="col" className="w-32 text-right font-normal">{shortDate(before.on)}</th></tr></thead>
        {part('Assets', 'assets', 'owned')}
        {part('Liabilities', 'debts', 'owed')}
        <tbody className="break-inside-avoid">
          <tr><th colSpan={3} scope="colgroup" className="pb-1 pt-5 text-left text-base font-medium">Equity</th></tr>
          {equity(s).map(([label, n]) => row(label, n, was.find(([l]) => l === label)?.[1] || 0))}
          {row('Total equity', s.worth, before.worth, true)}
          {row('Liabilities and equity', s.owed + s.worth, before.owed + before.worth, true)}
        </tbody>
      </table>
      <p className="mt-6 text-[13px] text-ink-3">Prepared from the records in the ERP and not audited. US dollars are counted at Rs {s.rate}.{s.final ? ' The month is closed.' : ''}</p>
    </article>
  );
}

export default function BalanceSheet() {
  const exportPage = usePageExport();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const wanted = useRef();
  // This month is shown as it is today, every other month at its end.
  const on = month === thisMonth() ? localToday() : lastDayOf(month);
  const load = useCallback(async () => {
    wanted.current = on;
    setFailed(false);
    try {
      const { data: res } = await balanceAPI.sheet(on);
      if (wanted.current === on) setData(res.data);
    } catch {
      if (wanted.current === on) setFailed(true);
    }
  }, [on]);
  useEffect(() => {
    load();
  }, [load]);
  if (failed) return <LoadError what="the balance sheet" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { sheet: s, before, company, gaps } = data;
  const columns = [s.on === localToday() ? 'Today' : shortDate(s.on), shortDate(before.on)];
  const was = equity(before);
  const csv = () => {
    const rows = (name) => visible(s[name], before[name]).map((l) => [l.label, l.amount, l.before]);
    exportPage(`the balance sheet of ${s.on}`, `Balance sheet ${s.on}.csv`, [['In PKR', s.on, before.on], ['Assets'], ...rows('assets'), ['Total assets', s.owned, before.owned], ['Liabilities'], ...rows('debts'), ['Total liabilities', s.owed, before.owed], ['Equity'], ...equity(s).map(([l, n]) => [l, n, was.find(([k]) => k === l)?.[1] || 0]), ['Total equity', s.worth, before.worth]]);
  };
  return (
    <>
      <Printable><Paper sheet={s} before={before} company={company} /></Printable>
      <PageHeader
        title="Balance sheet"
        description="Filled in from your records, so there is nothing to type here"
        actions={
          <>
            <MonthPicker value={month} max={thisMonth()} onChange={setMonth} />
            <button type="button" onClick={csv} className="btn-secondary">Export CSV</button>
            <button type="button" onClick={() => printAs(`Balance sheet ${s.on}`)} className="btn-secondary"><Printer size={16} strokeWidth={1.5} /> Print or save as PDF</button>
          </>
        }
      />
      <div className={`space-y-6 transition-opacity ${s.on === on ? '' : 'opacity-50'}`} aria-busy={s.on !== on}>
        {s.final && <p className="flex items-center gap-2 rounded-lg bg-brand-tint px-4 py-3 text-brand"><Lock size={16} strokeWidth={1.75} className="shrink-0" /> This month is closed. These are the figures from the day it was closed.</p>}
        {!!gaps.length && (
          <section className="rounded-lg bg-warn-tint px-4 py-3 text-warn">
            <h2 className="font-medium">These figures are not complete yet</h2>
            <ul className="mt-1 space-y-1">{gaps.map((g) => <li key={g.text}><Link href={g.href} className="underline underline-offset-2">{readable(g.text)}</Link></li>)}</ul>
          </section>
        )}
        <Stats columns={3}>
          <Stat label="The company owns" value={pkr(s.owned)} note={change(s.owned, before.owned)} />
          <Stat label="The company owes" value={pkr(s.owed)} note={change(s.owed, before.owed)} />
          <Stat className="col-span-2 lg:col-span-1" label="What is left for the owners" value={pkr(s.worth)} tone={s.worth < 0 ? 'bad' : undefined} note={change(s.worth, before.worth)} />
        </Stats>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Side title="What the company owns" lines={visible(s.assets, before.assets)} sum={s.owned} before={before.owned} columns={columns} empty="Add your bank accounts first." />
          <div className="space-y-6">
            <Side title="What the company owes" lines={visible(s.debts, before.debts)} sum={s.owed} before={before.owed} columns={columns} empty="The company owes nothing." />
            <Card title="What is left for the owners" flush>
              <ul className="divide-y divide-line">
                {equity(s).map(([label, n]) => <li key={label} className={`${COLUMNS} px-5 py-3`}><span>{label}</span><Amounts now={n} before={was.find(([l]) => l === label)?.[1] || 0} /></li>)}
                <li className={`${COLUMNS} px-5 py-4 text-[16px]`}><span className="font-semibold">Total</span><Amounts strong now={s.worth} before={before.worth} /></li>
              </ul>
              <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">Earned and kept includes everything the company had before you started using the ERP. US dollars are counted at Rs {s.rate}.</p>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
