'use client';

import { useEffect, useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import { accountsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { formatMonth, localToday, shortDate } from '../../lib/people';
import Printable, { printAs } from '../Printable';
import SidePanel from '../SidePanel';
import { IconButton } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');
const WHAT = { salary: (h) => `From the ${formatMonth(h.month)} salary`, settlement: () => 'From the final settlement', returned: () => 'Paid back by hand', written_off: () => 'Written off' };
const nameOf = (l) => (l.kind === 'loan' ? 'Loan' : 'Salary advance');

// Every step with what was left after it. A part without a day keeps its place.
function steps(loan) {
  const dated = [...loan.history].sort((a, b) => (a.day || `${a.month}-31`).localeCompare(b.day || `${b.month}-31`));
  let left = loan.amount;
  return dated.map((h) => {
    left -= h.amount;
    return { ...h, what: WHAT[h.kind](h), left };
  });
}

function Statement({ loan: l, company }) {
  return (
    <article className="text-sm text-ink">
      <header className="flex items-start justify-between gap-6">
        <div><p className="text-base font-medium">{company?.name}</p><p className="whitespace-pre-line text-ink-2">{company?.address}</p></div>
        <div className="text-right"><h1 className="text-2xl">{nameOf(l)} statement</h1><p>{shortDate(localToday())}</p></div>
      </header>
      <p className="mt-8 text-base font-medium">{l.employeeName}</p>
      <table className="mt-4 w-full">
        <thead><tr className="border-b border-line-2 text-[13px] text-ink-3"><th scope="col" className="py-2 text-left font-normal">Date</th><th scope="col" className="py-2 text-left font-normal">What</th><th scope="col" className="py-2 text-right font-normal">Amount</th><th scope="col" className="py-2 text-right font-normal">Left</th></tr></thead>
        <tbody>
          <tr className="border-b border-line"><td className="py-2">{shortDate(l.givenOn)}</td><td>Paid out</td><td className="text-right">{pkr(l.amount)}</td><td className="text-right">{pkr(l.amount)}</td></tr>
          {/* eslint-disable-next-line react/no-array-index-key */}
          {steps(l).map((h, i) => <tr key={i} className="border-b border-line"><td className="py-2">{h.day ? shortDate(h.day) : ''}</td><td>{h.what}</td><td className="text-right">{pkr(-h.amount)}</td><td className="text-right">{pkr(h.left)}</td></tr>)}
        </tbody>
      </table>
      <div className="mt-4 flex justify-between border-t-2 border-ink pt-3 text-base font-medium"><span>Still to pay back</span><span>{pkr(l.left)}</span></div>
      <div className="mt-20 grid grid-cols-2 gap-16"><p className="border-t border-ink pt-2">{l.employeeName}</p><p className="border-t border-ink pt-2">For the company</p></div>
    </article>
  );
}

// One advance or loan from the first day to the last, with a statement to print and sign.
export default function StaffLoanView({ loan: l, busy, mayWriteOff, onClose, onRepay, onUndo, onWriteOff }) {
  const [company, setCompany] = useState(null);
  useEffect(() => {
    accountsAPI.settings().then((res) => setCompany(res.data.data.company)).catch(() => {});
  }, []);
  const given = l.status === 'given';
  const rows = [['Amount', pkr(l.amount)], ['Taken back', `${pkr(l.instalment)} a month from ${formatMonth(l.startMonth)}`], ['Reason', l.reason], ['Added by', l.createdBy?.name], [l.status === 'rejected' ? 'Rejected by' : 'Approved by', l.decidedBy?.name], ['Still to pay back', given ? pkr(l.left) : '']];
  return (
    <SidePanel
      title={`${nameOf(l)} of ${l.employeeName}`}
      onClose={onClose}
      footer={given && (
        <>
          {l.left > 0 && mayWriteOff && <button type="button" disabled={busy} onClick={onWriteOff} className="btn-quiet">Write off the rest</button>}
          <button type="button" onClick={() => printAs(`${nameOf(l)} statement ${l.employeeName}`)} className="btn-secondary"><Printer size={16} strokeWidth={1.5} /> Print statement</button>
          {l.left > 0 && <button type="button" onClick={onRepay} className="btn-primary">Paid back by hand</button>}
        </>
      )}
    >
      {given && <Printable><Statement loan={l} company={company} /></Printable>}
      <dl className="divide-y divide-line">
        {rows.filter(([, value]) => value).map(([label, value]) => <div key={label} className="grid grid-cols-[130px_1fr] gap-4 py-2.5"><dt className="text-ink-3">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}
      </dl>
      {given && (
        <>
          <h3 className="mb-2 mt-6 font-semibold">History</h3>
          <ul className="divide-y divide-line border-y border-line">
            <li className="flex justify-between gap-4 py-3"><span><span className="block font-medium">Paid out</span><span className="block text-[13px] text-ink-3">{shortDate(l.givenOn)}</span></span><span className="font-medium">{pkr(l.amount)}</span></li>
            {steps(l).map((h, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0"><span className="block font-medium">{h.what}</span><span className="block break-words text-[13px] text-ink-3">{[h.day && shortDate(h.day), h.note].filter(Boolean).join(', ')}</span></span>
                <span className="flex shrink-0 items-center gap-1"><span className="text-right"><span className="block font-medium">{pkr(-h.amount)}</span><span className="block text-[13px] text-ink-3">{pkr(h.left)} left</span></span>{h.kind === 'returned' && !l.writtenOff?.amount && <IconButton icon={Trash2} label="Delete this repayment" disabled={busy} onClick={() => onUndo(h)} />}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </SidePanel>
  );
}
