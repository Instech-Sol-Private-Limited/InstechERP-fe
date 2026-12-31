'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { attendanceAPI, employeesAPI, expensesAPI, leavesAPI, payrollRunsAPI, payrollsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useMoney } from '../../hooks/useMoney';
import { canSeeSalaries, runsHr } from '../../lib/roles';
import { formatMonth, formatRange, leaveLabel, localToday, plural, thisMonth } from '../../lib/people';
import { RequestStatus } from '../approvals';
import MonthPicker from '../MonthPicker';
import WaitingStrip from '../WaitingStrip';
import Attention from './Attention';
import { BarList, Card, LoadError, PageHeader, PageLoading, Person, Stat, Stats } from '../ui';

const STEPS = ['Prepared', 'Sent for approval', 'Approved', 'Paid'];
const stepOf = (run, rows) => ({ submitted: 2, under_review: 2, amendment_requested: 1, approved: 3, paid: 4 })[run?.status] || (rows ? 1 : 0);
const pkr = (rows, key, fallback) => rows.reduce((s, r) => s + Number(r[key] ?? r[fallback] ?? 0), 0);

function SheetProgress({ run, rows, month }) {
  const done = stepOf(run, rows);
  return (
    <Card title="Salary sheet" description={formatMonth(month)} action={<Link href="/hr?tab=payroll" className="link">Open payroll</Link>}>
      <ol className="space-y-3">
        {STEPS.map((step, i) => (
          <li key={step} className={`flex items-center gap-3 ${i < done ? 'text-ink' : 'text-ink-3'}`}>
            <span className={`h-3 w-3 rounded-[3px] ${i < done ? 'bg-brand-bright' : 'bg-line-2'}`} aria-hidden="true" />
            {step}
            {i < done && <span className="sr-only">, done</span>}
          </li>
        ))}
      </ol>
      {run?.status === 'amendment_requested' && <p className="mt-4 rounded-lg bg-bad-tint px-3 py-2 text-bad">Changes requested: {run.amendmentReason || 'see Salary approvals'}</p>}
      {!rows && <p className="mt-4 text-ink-3">Nobody is on this month&apos;s sheet yet.</p>}
    </Card>
  );
}

export default function OverviewPanel() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const seesTime = user?.role !== 'accountant';
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const money = useMoney(data?.rate);

  const wanted = useRef();
  const load = useCallback(async () => {
    wanted.current = month;
    setFailed(false);
    const none = { data: { data: [] } };
    try {
      const [employees, payrolls, expenses, runs, today, leaves] = await Promise.all([
        employeesAPI.list({ status: 'active' }),
        showSalaries ? payrollsAPI.list({ month }) : none,
        expensesAPI.list({ month, limit: 1000 }),
        showSalaries ? payrollRunsAPI.list({ month }) : none,
        seesTime ? attendanceAPI.list({ date: localToday() }) : none,
        seesTime ? leavesAPI.list({ status: 'pending' }) : none,
      ]);
      if (wanted.current !== month) return;
      setData({
        month,
        rate: expenses.data.currencySettings?.usdToPkrRate,
        employees: employees.data.data,
        payrolls: payrolls.data.data,
        expenses: expenses.data.data,
        run: runs.data.data[0],
        today: today.data.data,
        leaves: leaves.data.data,
      });
    } catch {
      setFailed(true);
    }
  }, [month, showSalaries, seesTime]);
  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadError what="the overview" onRetry={load} />;
  if (!data) return <PageLoading />;
  const unpaid = data.payrolls.filter((p) => p.status !== 'paid');
  const active = new Set(data.employees.map((e) => e._id));
  const marked = data.today.filter((r) => active.has(r.employee?._id));
  const count = (...statuses) => marked.filter((r) => statuses.includes(r.status)).length;
  const departments = Object.entries(data.employees.reduce((m, e) => ({ ...m, [e.department || 'No department']: (m[e.department || 'No department'] || 0) + 1 }), {})).map(([label, value]) => ({ label, value }));

  return (
    <>
      <PageHeader title={showSalaries ? 'People and payroll' : 'People'} actions={<MonthPicker value={month} onChange={setMonth} />} />
      <div className="space-y-6">
        {user?.role === 'hr' && <WaitingStrip />}
        {runsHr(user) && <Attention />}
        <Stats columns={!showSalaries ? 2 : data.payrolls.length ? 4 : 3}>
          <Stat label="Active employees" value={data.employees.length} href="/hr?tab=employees" />
          {showSalaries && <Stat label="Payroll" value={data.payrolls.length ? money.show(pkr(data.payrolls, 'netSalaryPKR', 'netSalary'), 'PKR', { round: true }) : 'Not prepared'} href="/hr?tab=payroll" />}
          {showSalaries && data.payrolls.length > 0 && <Stat label="Salaries still to pay" value={money.show(pkr(unpaid, 'netSalaryPKR', 'netSalary'), 'PKR', { round: true })} note={unpaid.length ? plural(unpaid.length, 'salary', 'salaries') : 'All paid'} />}
          <Stat label="Expenses" value={money.show(pkr(data.expenses, 'amountPKR', 'amount'), 'PKR', { round: true })} href="/hr?tab=expenses" />
        </Stats>
        <div className={`grid gap-6 ${seesTime && showSalaries ? 'xl:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {seesTime && (
            <Card title="Today" action={<Link href="/hr?tab=attendance" className="link">Open attendance</Link>}>
              <dl className="grid grid-cols-2 gap-4">
                {[
                  ['At work', count('present', 'late', 'half_day')],
                  ['Late', count('late')],
                  ['On leave', count('leave')],
                  ['Absent', count('absent')],
                ].map(([label, value]) => <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="text-2xl font-medium">{value}</dd></div>)}
              </dl>
              {data.employees.length > marked.length && <p className="mt-4 text-ink-3">{plural(data.employees.length - marked.length, 'person', 'people')} not marked yet</p>}
            </Card>
          )}
          {showSalaries && <SheetProgress run={data.run} rows={data.payrolls.length} month={data.month} />}
          <Card title="People by department"><BarList rows={departments} format={(v) => v} empty="No active employees" /></Card>
        </div>
        {seesTime && (
          <Card title="Leave requests waiting" action={<Link href="/hr?tab=leaves" className="link">All requests</Link>} flush>
            {data.leaves.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {data.leaves.slice(0, 5).map((l) => (
                  <li key={l._id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <Person name={l.employee?.employeeName || 'Former employee'} detail={`${leaveLabel(l.type)}, ${formatRange(l.startDate, l.endDate)}`} />
                    <RequestStatus request={l} />
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-6 text-ink-2">Everybody has an answer. New requests show up here.</p>}
          </Card>
        )}
      </div>
    </>
  );
}
