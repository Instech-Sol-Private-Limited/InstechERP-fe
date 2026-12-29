'use client';

import { useEffect } from 'react';
import { formatMoney } from '../../lib/currency';
import { formatMonth, shortDate } from '../../lib/people';
import Printable, { printAs } from '../Printable';

const EARNED = [['baseSalary', 'Base salary'], ['allowance', 'Allowance'], ['bonus', 'Bonus'], ['overtime', 'Overtime']];
const TAKEN = [['deductions', 'Unpaid days and other deductions'], ['tax', 'Income tax'], ['eobi', 'EOBI'], ['advance', 'Advance'], ['loanDeduction', 'Loan']];

// Opens the print window for one salary, then closes itself.
export default function Payslip({ salary: p, company = {}, onDone }) {
  useEffect(() => {
    const timer = setTimeout(() => { printAs(`Payslip ${p.employeeName} ${p.month}`); onDone(); }, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const money = (n) => formatMoney(n, p.currency || 'PKR');
  const part = (title, fields) => {
    const rows = fields.filter(([k]) => p[k] > 0);
    return (
      <section>
        <h2 className="border-b border-line-2 pb-2">{title}</h2>
        {rows.map(([k, label]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2"><span>{label}</span><span>{money(p[k])}</span></div>)}
        <div className="flex justify-between py-2 font-medium"><span>Total</span><span>{money(rows.reduce((s, [k]) => s + p[k], 0))}</span></div>
      </section>
    );
  };
  return (
    <Printable>
      <article className="text-sm text-ink">
        <header className="flex items-start justify-between gap-6">
          <div><p className="text-base font-medium">{company.name}</p><p className="whitespace-pre-line text-ink-2">{company.address}</p></div>
          <div className="text-right"><h1 className="font-display text-2xl">Payslip</h1><p>{formatMonth(p.month)}</p></div>
        </header>
        <dl className="mt-8 grid grid-cols-2 gap-x-12 gap-y-1.5">
          {[['Name', p.employeeName], ['Designation', p.role], ['Department', p.department], ['Bank account', [p.employee?.bankName, p.employee?.bankAccountNumber].filter(Boolean).join(', ')], ['Days worked', `${p.presentDays || 0} of ${p.workingDays || 0}`], ['Leave', `${p.paidLeaves || 0} paid, ${p.unpaidLeaves || 0} unpaid`], ['Days absent', String(p.absentDays || 0)], ['Paid on', p.paidDate ? shortDate(p.paidDate) : 'Not paid yet']].map(([label, value]) => value && <div key={label} className="flex justify-between gap-4"><dt className="text-ink-3">{label}</dt><dd className="text-right">{value}</dd></div>)}
        </dl>
        <div className="mt-8 grid grid-cols-2 gap-12">{part('Earned', EARNED)}{part('Taken off', TAKEN)}</div>
        <div className="mt-4 flex justify-between border-t-2 border-ink pt-3 text-base font-medium"><span>Net salary</span><span>{money(p.netSalary)}</span></div>
        {p.eobiEmployer > 0 && <p className="mt-3 text-ink-3">The company also paid {money(p.eobiEmployer)} to EOBI for you.</p>}
      </article>
    </Printable>
  );
}
