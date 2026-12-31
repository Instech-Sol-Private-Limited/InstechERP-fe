'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, Minus, X } from 'lucide-react';
import { closeAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatMoney } from '../../lib/currency';
import { hasFullAccess } from '../../lib/roles';
import { errorText, formatMonth, sentence, shiftMonth, shortDate, thisMonth } from '../../lib/people';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import { Badge, Card, DataTable, LoadError, PageHeader, PageLoading } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');

function Mark({ check }) {
  const [box, Icon, label] = check.ok ? ['bg-brand text-white', Check, 'Done'] : check.must ? ['bg-bad-tint text-bad', X, 'Still to do'] : ['bg-warn-tint text-warn', Minus, 'Worth a look'];
  return <span role="img" aria-label={label} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${box}`}><Icon size={13} strokeWidth={2.5} /></span>;
}

export default function ClosePanel() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const wantedMonth = /^\d{4}-\d{2}$/.test(params.get('month') || '') ? params.get('month') : shiftMonth(thisMonth(), -1);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const wanted = useRef();
  const load = useCallback(async () => {
    wanted.current = wantedMonth;
    setFailed(false);
    try {
      const { data: res } = await closeAPI.get(wantedMonth);
      if (wanted.current === wantedMonth) setData(res.data);
    } catch {
      setFailed(true);
    }
  }, [wantedMonth]);
  useEffect(() => {
    load();
  }, [load]);
  const setMonth = (month) => router.push(`/accounts?tab=close&month=${month}`, { scroll: false });
  const run = async (call, message) => {
    setBusy(true);
    try {
      await call();
      if (message) toast.success(message);
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
    }
    await load();
    setBusy(false);
    window.dispatchEvent(new Event('approvals-changed'));
  };
  if (failed) return <LoadError what="the month-end" onRetry={load} />;
  if (!data || data.month !== wantedMonth) return <PageLoading />;

  const { month, status, checks, ready, over, result, before, budget } = data;
  const name = formatMonth(month);
  const decides = hasFullAccess(user);
  const closed = status === 'closed';
  const send = async () => {
    if (await confirm({ title: `Send ${name} for closing?`, body: 'The Operations Manager looks at it and closes the month.', action: 'Send', danger: false })) run(() => closeAPI.send(month), 'Sent to the Operations Manager');
  };
  const close = async () => {
    if (await confirm({ title: `Close ${name}?`, body: 'Payments, bills, expenses and salaries of this month can no longer be added, changed or deleted.', action: 'Close the month', danger: false })) run(() => closeAPI.close(month), `${name} is closed`);
  };
  const open = async () => {
    const comment = await confirm({ title: closed ? `Open ${name} again?` : `Send ${name} back?`, body: closed ? 'Its records can be changed again until it is closed.' : 'Accounts can change it and send it again.', action: closed ? 'Open again' : 'Send back', danger: closed, input: { label: 'Why (Accounts sees this)', required: true } });
    if (comment) run(() => closeAPI.open(month, comment), closed ? 'The month is open again' : 'Sent back');
  };

  const line = (label, now, last, limit) => ({ label, now, last, limit });
  const categories = [...new Set([...Object.keys(result.byCategory), ...Object.keys(before.byCategory), ...Object.keys(budget || {}).filter((k) => k !== 'payroll')])].sort();
  const rows = [
    line('Income', result.income, before.income),
    line('Salaries', result.payroll, before.payroll, budget?.payroll),
    ...categories.map((c) => line(c === 'salary' ? 'Tax, EOBI, advances and settlements' : sentence(c), result.byCategory[c] || 0, before.byCategory[c] || 0, budget?.[c])),
    line('Profit', result.profit, before.profit),
  ];
  return (
    <>
      <PageHeader
        title="Month-end"
        description={`Check ${name} and close it, so its figures can no longer change`}
        actions={
          <>
            <MonthPicker value={month} max={thisMonth()} onChange={setMonth} />
            {(closed || status === 'waiting') && decides && <button type="button" disabled={busy} onClick={open} className="btn-secondary">{closed ? 'Open again' : 'Send back'}</button>}
            {status === 'open' && !decides && <button type="button" disabled={busy || !ready || !over} onClick={send} className="btn-primary">Send for closing</button>}
            {!closed && decides && <button type="button" disabled={busy || !ready || !over} onClick={close} className="btn-primary">Close the month</button>}
          </>
        }
      />
      <div className="space-y-6">
        {closed && <p className="rounded-lg bg-brand-tint px-4 py-3 text-brand">Closed{data.closedBy?.name ? ` by ${data.closedBy.name}` : ''} on {shortDate(data.closedAt)}. Nothing in this month can change.</p>}
        {status === 'waiting' && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Sent{data.sentBy?.name ? ` by ${data.sentBy.name}` : ''} on {shortDate(data.sentAt)}, waiting for the Operations Manager.</p>}
        {status === 'open' && data.comment && <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">Sent back: {data.comment}</p>}
        {!over && <p className="rounded-lg bg-canvas px-4 py-3 text-ink-2 ring-1 ring-line">{name} is not over yet, so it cannot be closed.</p>}
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Card title="Checklist" description="The ERP checks most of this for you. Tick the last ones yourself" flush>
            <ul className="divide-y divide-line border-t border-line">
              {checks.map((c) => (
                <li key={c.key} className="relative flex items-start gap-3 px-5 py-3">
                  {c.manual ? <input type="checkbox" id={`tick-${c.key}`} className="mt-1 h-4 w-4 shrink-0" checked={c.ok} disabled={busy || closed} onChange={(e) => run(() => closeAPI.tick(month, c.key, e.target.checked))} /> : <Mark check={c} />}
                  <div className="min-w-0">
                    {c.manual ? <label htmlFor={`tick-${c.key}`} className="font-medium">{c.label}</label> : <Link href={c.href} className="stretch font-medium">{c.label}</Link>}
                    <p className="text-[13px] text-ink-3">{c.manual ? (c.ok ? [c.by, shortDate(c.at)].filter(Boolean).join(', ') : 'Tick it when you have checked') : c.detail}{c.manual && c.href && <> <Link href={c.href} className="link">Open</Link></>}</p>
                  </div>
                  {!c.ok && !c.must && <span className="ml-auto shrink-0"><Badge tone="warn">Can wait</Badge></span>}
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Result" description="In rupees, with the month before and the budget" flush>
            <DataTable
              label={`Result of ${name}`}
              rowKey={(r) => r.label}
              rows={rows}
              columns={[
                { label: 'What', cell: (r) => <span className={['Income', 'Profit'].includes(r.label) ? 'font-medium' : ''}>{r.label}</span> },
                { label: formatMonth(month, 'short'), right: true, cell: (r) => <span className={`whitespace-nowrap font-medium ${r.now < 0 || (r.limit && r.now > r.limit) ? 'text-bad' : 'text-ink'}`}>{pkr(r.now)}</span> },
                { label: formatMonth(shiftMonth(month, -1), 'short'), right: true, cell: (r) => <span className="whitespace-nowrap">{pkr(r.last)}</span> },
                { label: 'Budget', right: true, cell: (r) => (r.limit ? <span className="whitespace-nowrap">{pkr(r.limit)}</span> : '—') },
              ]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
