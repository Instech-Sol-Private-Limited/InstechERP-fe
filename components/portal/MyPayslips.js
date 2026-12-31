'use client';

import { useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { portalAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { formatMonth, shortDate, thisMonth } from '../../lib/people';
import { EARNED, TAKEN, correctionLines } from '../../lib/payslip';
import { useRecords } from '../../hooks/useRecords';
import Payslip from '../hr/Payslip';
import { Badge, Card, Empty, LoadError, Loading } from '../ui';
import { SalaryQuestionForm } from './RequestForms';

const money = (n, p) => formatMoney(n, p.currency || 'PKR');

function Lines({ title, fields, p }) {
  const rows = fields.filter(([k]) => p[k] > 0);
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-[13px] text-ink-3">{title}</h3>
      <dl className="space-y-1.5">{rows.map(([k, label]) => <div key={k} className="flex justify-between gap-4"><dt className="text-ink-2">{label}</dt><dd className="whitespace-nowrap">{money(p[k], p)}</dd></div>)}</dl>
    </div>
  );
}

// The person's own approved salaries.
export default function MyPayslips({ onAsked }) {
  const { data, failed, load } = useRecords(portalAPI.payslips);
  const [open, setOpen] = useState(null);
  const [printing, setPrinting] = useState(null);
  const [asking, setAsking] = useState(null);
  if (failed) return <LoadError what="your payslips" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  const shown = open ?? data.payslips[0]?._id;
  return (
    <div className="space-y-4">
      {printing && <Payslip salary={printing} company={data.company} onDone={() => setPrinting(null)} />}
      {asking && <SalaryQuestionForm month={asking} onClose={() => setAsking(null)} onDone={onAsked} />}
      {!!data.coming.length && <p className="rounded-lg bg-info-tint px-4 py-3 text-info">On your next salary: {data.coming.map((c) => `${money(c.amount, c)} ${c.side === 'add' ? 'added' : 'taken back'} for ${formatMonth(c.month)}`).join(', ')}.</p>}
      {(data.loans || []).map((l) => (
        <Card key={l._id} title={l.kind === 'loan' ? 'Your loan' : 'Your salary advance'} description={`Paid out ${shortDate(l.givenOn)}`}>
          <dl className="space-y-1.5">
            {[['You got', l.amount], ['Paid back', l.repaid], ['Still to pay back', l.left]].map(([label, n]) => <div key={label} className="flex justify-between gap-4 last:font-medium"><dt>{label}</dt><dd className="whitespace-nowrap">{formatMoney(n, 'PKR')}</dd></div>)}
          </dl>
          <p className="mt-3 text-[13px] text-ink-3">{formatMoney(Math.min(l.instalment, l.left), 'PKR')} comes off your salary each month{l.startMonth > thisMonth() ? `, from ${formatMonth(l.startMonth)}` : ''}.</p>
        </Card>
      ))}
      <Card flush>
        {data.payslips.length ? (
          <ul className="divide-y divide-line">
            {data.payslips.map((p) => (
              <li key={p._id}>
                <button type="button" aria-expanded={shown === p._id} onClick={() => setOpen(shown === p._id ? '' : p._id)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-canvas focus-visible:ring-inset">
                  <span className="font-medium">{formatMonth(p.month)}</span>
                  <span className="flex items-center gap-3">
                    <Badge tone={p.status === 'paid' ? 'good' : 'info'} dot>{p.status === 'paid' ? 'Paid' : 'Approved'}</Badge>
                    <span className="font-medium">{money(p.netSalary, p)}</span>
                    <ChevronDown size={16} strokeWidth={1.5} className={`text-ink-3 transition-transform ${shown === p._id ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {shown === p._id && (
                  <div className="space-y-5 px-5 pb-5">
                    <p className="text-ink-3">{[`${p.presentDays} of ${p.workingDays} days worked`, p.paidLeaves > 0 && `${p.paidLeaves} paid leave`, p.unpaidLeaves > 0 && `${p.unpaidLeaves} unpaid leave`, p.absentDays > 0 && `${p.absentDays} absent`, p.paidDate && `paid on ${shortDate(p.paidDate)}`].filter(Boolean).join(', ')}</p>
                    <div className="grid gap-6 sm:grid-cols-2"><Lines title="Earned" fields={EARNED} p={p} /><Lines title="Taken off" fields={TAKEN} p={p} /></div>
                    {correctionLines(p).map((t) => <p key={t} className="text-[13px] text-ink-3">{t}</p>)}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setPrinting(p)} className="btn-secondary btn-sm"><Printer size={16} strokeWidth={1.5} /> Print or save as PDF</button>
                      <button type="button" onClick={() => setAsking(p.month)} className="btn-quiet btn-sm">Something is wrong</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <Empty title="No payslips yet">A payslip shows up here once the salary is approved.</Empty>}
      </Card>
    </div>
  );
}
