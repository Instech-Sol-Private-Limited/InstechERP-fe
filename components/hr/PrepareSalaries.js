'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { payrollsAPI } from '../../lib/api';
import { readable } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { errorText, formatMonth, plural } from '../../lib/people';
import RecordForm from '../RecordForm';
import { Loading } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');

// Shows the salaries the ERP worked out for everyone who is not on the sheet yet, and adds the chosen ones.
export default function PrepareSalaries({ month, onClose, onDone }) {
  const [cutAbsence, setCutAbsence] = useState(true);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState('');
  useEffect(() => {
    let current = true;
    setData(null);
    setFailed('');
    payrollsAPI.prepare({ month, cutAbsence })
      .then((res) => current && setData(res.data.data))
      .catch((err) => current && setFailed(errorText(err, 'Could not work out the salaries')));
    return () => { current = false; };
  }, [month, cutAbsence]);
  const chosen = (form) => (data?.ready || []).filter((r) => !form.out.includes(r.employee));

  const list = (form, set) => {
    if (failed) return <p className="text-bad">{failed}</p>;
    if (!data) return <Loading />;
    if (!data.ready.length) return <p className="text-ink-3">Everyone who can be paid is already on the sheet.</p>;
    const toggle = (id) => set({ out: form.out.includes(id) ? form.out.filter((x) => x !== id) : [...form.out, id] });
    return (
      <ul className="divide-y divide-line rounded-lg border border-line">
        {data.ready.map((r) => (
          <li key={r.employee}>
            <label className="flex items-start gap-3 px-4 py-3">
              <input type="checkbox" className="mt-1 shrink-0" checked={!form.out.includes(r.employee)} onChange={() => toggle(r.employee)} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-medium">{r.employeeName}</span><span className="font-medium">{pkr(r.net)}</span></span>
                <span className="block text-[13px] text-ink-3">{[`Salary ${pkr(r.baseSalary)}`, r.deductions && `unpaid days ${pkr(r.deductions)}`, r.tax && `tax ${pkr(r.tax)}`, r.eobi && `EOBI ${pkr(r.eobi)}`, r.advance && `advance ${pkr(r.advance)}`, r.loanDeduction && `loan ${pkr(r.loanDeduction)}`, r.arrears && `${pkr(r.arrears)} added for earlier months`, r.recovery && `${pkr(r.recovery)} taken back for earlier months`].filter(Boolean).join(', ')}</span>
                {r.notes.map((n) => <span key={n} className="block text-[13px] text-ink-2">{readable(n)}</span>)}
              </span>
            </label>
          </li>
        ))}
      </ul>
    );
  };
  return (
    <RecordForm
      title={`Prepare salaries for ${formatMonth(month)}`}
      description="Worked out from salaries, joining dates, attendance, unpaid leave, tax and loans. You can still change each one on the sheet"
      submitLabel="Add to sheet"
      initial={{ out: [] }}
      onClose={onClose}
      onSave={async (form) => {
        const people = chosen(form);
        if (!people.length) { toast.error('Choose at least one person'); return false; }
        const res = await payrollsAPI.prepare({ month, cutAbsence, employees: people.map((r) => r.employee) });
        toast.success(`${plural(res.data.data.added, 'salary', 'salaries')} added`);
        onDone();
        return true;
      }}
      summary={(form) => data && <div className="flex items-baseline justify-between"><span className="text-ink-2">{plural(chosen(form).length, 'person', 'people')}, to pay</span><span className="text-lg font-medium">{pkr(chosen(form).reduce((s, r) => s + r.net, 0))}</span></div>}
      sections={[
        { fields: [
          { name: 'cutAbsence', wide: true, render: () => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1" checked={cutAbsence} onChange={(e) => setCutAbsence(e.target.checked)} /><span>Take days marked absent off the salary<span className="block text-[13px] text-ink-3">Unpaid leave is always taken off. Days without any record are paid</span></span></label> },
          data && !data.salaryTax && { name: 'taxOff', wide: true, render: () => <p className="text-[13px] text-ink-3">Income tax is switched off in Accounts settings, so none is taken off.</p> },
          { name: 'list', wide: true, render: list },
        ].filter(Boolean) },
        ...(data?.skipped.length ? [{ title: 'Left out', fields: [{ name: 'skipped', wide: true, render: () => <ul className="space-y-2">{data.skipped.map((s) => <li key={s.employee}><span className="font-medium">{s.employeeName}</span><span className="block text-[13px] text-ink-3">{readable(s.why)}</span></li>)}</ul> }] }] : []),
      ]}
    />
  );
}
