'use client';

import Link from 'next/link';
import { accountsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { KIND_SHORT, readable } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { formatDay, formatMonth, plural, sentence } from '../../lib/people';
import AttentionList from '../AttentionList';
import { Card, Empty, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');
const sum = (list) => list.reduce((s, a) => s + a.amount, 0);

function Ages({ title, rows, href, empty }) {
  const total = sum(rows);
  return (
    <Card title={title} action={<Link href={href} className="link">Open</Link>}>
      {total ? (
        <dl className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.key} className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">{r.label}</dt>
              <dd className={r.amount && r.key !== 'notDue' ? 'font-medium text-bad' : r.amount ? 'font-medium' : 'text-ink-3'}>{pkr(r.amount)}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2.5"><dt>Total</dt><dd className="font-medium">{pkr(total)}</dd></div>
        </dl>
      ) : <p className="text-ink-3">{empty}</p>}
    </Card>
  );
}

function Budget({ rows, month }) {
  return (
    <Card title="Budget" description={formatMonth(month)} action={<Link href="/accounts?tab=settings" className="link">Change</Link>}>
      {rows.length ? (
        <ul className="space-y-4">
          {rows.map((r) => {
            const percent = Math.round((r.spent / r.limit) * 100);
            return (
              <li key={r.category}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="text-ink-2">{r.category === 'payroll' ? 'Salaries' : sentence(r.category)}</span><span><span className={`font-medium ${percent > 100 ? 'text-bad' : ''}`}>{pkr(r.spent)}</span> <span className="text-ink-3">of {pkr(r.limit)}</span></span></div>
                <div className="mt-1.5 h-1.5 rounded-sm bg-ink/5" role="img" aria-label={`${percent}% spent`}><div className={`h-full rounded-sm ${percent > 100 ? 'bg-bad' : 'bg-brand'}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-ink-3">Set a monthly budget for each category under Accounts settings, and see here how much of it is spent.</p>}
    </Card>
  );
}

export default function OverviewPanel() {
  const { data, failed, load } = useRecords(accountsAPI.overview);
  if (failed) return <LoadError what="the accounts overview" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { result } = data;
  return (
    <>
      <PageHeader title="Accounts" description={formatDay(data.today)} />
      <div className="space-y-6">
        <AttentionList items={data.items.map((i) => ({ ...i, detail: readable(i.detail) }))} />
        <Stats>
          <Stat label="Money in all accounts" value={data.cash === null ? 'No accounts yet' : pkr(data.cash)} href="/accounts?tab=bank" note={data.runway === null ? undefined : `Lasts about ${plural(data.runway, 'month')}`} />
          <Stat label="Clients owe you" value={pkr(sum(data.toReceive))} href="/accounts?tab=invoices" />
          <Stat label="Bills to pay" value={pkr(sum(data.toPay))} href="/accounts?tab=bills" />
          <Stat label={`Profit in ${formatMonth(data.month)}`} value={pkr(result.profit)} tone={result.profit < 0 ? 'bad' : undefined} note="So far" />
        </Stats>
        <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <Ages title="Unpaid invoices" rows={data.toReceive} href="/accounts?tab=invoices" empty="Clients have paid everything you invoiced." />
          <Ages title="Unpaid bills" rows={data.toPay} href="/accounts?tab=bills" empty="Every bill is paid." />
          <Budget rows={data.budget} month={data.month} />
        </div>
        <Card title="Bank and cash" action={<Link href="/accounts?tab=bank" className="link">Open</Link>} flush>
          {data.accounts.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {data.accounts.map((a) => <li key={a._id} className="flex items-center justify-between gap-4 px-5 py-3"><span><span className="font-medium">{a.name}</span><span className="block text-[13px] text-ink-3">{KIND_SHORT[a.kind]}</span></span><span className={`font-medium ${a.balance < 0 ? 'text-bad' : ''}`}>{formatMoney(a.balance, a.currency)}</span></li>)}
            </ul>
          ) : <Empty title="No accounts yet" action={<Link href="/accounts?tab=bank" className="btn-secondary">Add a bank account</Link>}>Add your bank accounts, wallets and petty cash, and the ERP keeps their balance.</Empty>}
        </Card>
      </div>
    </>
  );
}
