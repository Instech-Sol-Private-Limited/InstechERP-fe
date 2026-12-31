'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Calculator, Pencil, Plus, Printer, Send, Trash2 } from 'lucide-react';
import { employeesAPI, payrollRunsAPI, payrollsAPI } from '../../lib/api';
import { useMoney } from '../../hooks/useMoney';
import { useAddParam } from '../../hooks/useTab';
import { errorText, formatMonth, plural, thisMonth, toDateInput } from '../../lib/people';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import RecordForm from '../RecordForm';
import Payslip from './Payslip';
import OpenPoints from './OpenPoints';
import PrepareSalaries from './PrepareSalaries';
import { Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person, SearchInput, Stat, StatusBadge, Stats } from '../ui';

const DAYS = ['workingDays', 'presentDays', 'paidLeaves', 'unpaidLeaves', 'absentDays', 'lateDays'];
const EARNINGS = ['baseSalary', 'allowance', 'bonus', 'overtime'];
// Corrections of earlier months. They come from approved requests, so nobody types them here.
const EARNED = [...EARNINGS, 'arrears'];
const CUTS = ['deductions', 'advance', 'loanDeduction', 'tax', 'eobi'];
const TAKEN = [...CUTS, 'recovery'];
const blank = (month) => ({
  employee: '', employeeName: '', role: '', department: '', month,
  workingDays: 26, presentDays: 26, paidLeaves: 0, unpaidLeaves: 0, absentDays: 0, lateDays: 0,
  baseSalary: '', allowance: 0, bonus: 0, overtime: 0, deductions: 0, advance: 0, loanDeduction: 0, tax: 0, eobi: 0, eobiEmployer: 0,
  currency: 'PKR', status: 'pending', paidDate: '', paymentMethod: 'Bank Transfer', note: '',
});
const sum = (form, keys) => keys.reduce((s, k) => s + Number(form[k] || 0), 0);
const net = (form) => Math.max(sum(form, EARNED) - sum(form, TAKEN), 0);
const number = (name, label, extra) => ({ name, label, type: 'number', ...extra });

export default function PayrollPanel() {
  const confirm = useConfirm();
  const [month, setMonthKey] = useState(thisMonth());
  const wanted = useRef(month);
  const [data, setData] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [sending, setSending] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [printing, setPrinting] = useState(null);
  const money = useMoney(data?.rate);
  useAddParam(() => setEditing(blank(month)));

  // Another month starts empty, so its totals and buttons never belong to the previous one.
  const setMonth = (next) => {
    if (next === month) return;
    setData(null);
    setMonthKey(next);
  };
  const load = useCallback(async () => {
    wanted.current = month;
    setFailed(false);
    try {
      const [rows, runs, people] = await Promise.all([payrollsAPI.list({ month }), payrollRunsAPI.list({ month }), employeesAPI.list()]);
      if (wanted.current !== month) return;
      setData({ rows: rows.data.data || [], run: runs.data.data?.[0], rate: rows.data.currencySettings?.usdToPkrRate, company: rows.data.company });
      setEmployees(people.data.data || []);
    } catch {
      setFailed(true);
    }
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => data?.rows || [], [data]);
  const shown = useMemo(() => rows.filter((p) => (!status || p.status === status) && `${p.employeeName} ${p.role} ${p.department}`.toLowerCase().includes(query.trim().toLowerCase())), [rows, query, status]);
  const total = (list) => list.reduce((s, p) => s + Number(p.netSalaryPKR ?? p.netSalary ?? 0), 0);
  const onSheet = new Set(rows.map((p) => p.employee?._id || p.employee));
  const missing = employees.filter((e) => e.status === 'active' && !onSheet.has(e._id));
  const unpaid = rows.filter((p) => p.status !== 'paid');
  const run = data?.run;
  const signedOff = ['approved', 'paid'].includes(run?.status);
  const canSend = rows.length > 0 && (!run || ['draft', 'rejected', 'amendment_requested'].includes(run.status));

  const save = async (form) => {
    const payload = Object.fromEntries(Object.keys(blank(month)).map((k) => [k, form[k] ?? '']));
    [...DAYS, ...EARNINGS, ...CUTS, 'eobiEmployer'].forEach((k) => { payload[k] = Number(form[k] || 0); });
    payload.employee = form.employee || null;
    payload.paidDate = form.paidDate || null;
    if (form._id) await payrollsAPI.update(form._id, payload);
    else await payrollsAPI.create(payload);
    toast.success(form._id ? 'Salary updated' : 'Salary added');
    if (form.month !== month) setMonth(form.month);
    else load();
  };
  const pick = (patch) => {
    if (patch.employee === undefined) return {};
    const e = employees.find((x) => x._id === patch.employee);
    return e ? { employeeName: e.employeeName, role: e.designation || '', department: e.department || '', baseSalary: e.basicSalary || 0 } : { employeeName: '', role: '', department: '', baseSalary: '' };
  };
  const remove = async (p) => {
    if (!(await confirm({ title: `Delete ${p.employeeName}'s salary?`, body: `This removes them from the ${formatMonth(p.month)} sheet.` }))) return;
    try {
      await payrollsAPI.delete(p._id);
      toast.success('Salary deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the salary'));
    }
  };
  const send = async () => {
    const note = await confirm({
      title: `Send ${formatMonth(month)} for approval?`,
      body: `${plural(rows.length, 'salary', 'salaries')}, ${money.text(total(rows))} in total.${missing.length ? ` ${plural(missing.length, 'active employee is', 'active employees are')} not on the sheet.` : ''}`,
      action: 'Send for approval',
      danger: false,
      input: { label: 'Note (optional)' },
    });
    if (note === null) return;
    setSending(true);
    try {
      await payrollRunsAPI.submitMonth({ month, note });
      toast.success('Salary sheet sent');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not send the salary sheet'));
    } finally {
      setSending(false);
    }
  };
  const add = <button type="button" onClick={() => setEditing(blank(month))} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Add salary</button>;
  const prepare = <button type="button" onClick={() => setPreparing(true)} className={rows.length ? 'btn-secondary' : 'btn-primary'}><Calculator size={16} strokeWidth={1.5} /> Prepare salaries</button>;

  return (
    <>
      <PageHeader
        title="Payroll"
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            {add}
            {!!missing.length && !signedOff && prepare}
            {canSend && <button type="button" disabled={sending} onClick={send} className="btn-primary"><Send size={16} strokeWidth={1.5} /> {sending ? 'Sending…' : 'Send for approval'}</button>}
          </>
        }
      />
      {preparing && <PrepareSalaries month={month} onClose={() => setPreparing(false)} onDone={load} />}
      {printing && <Payslip salary={printing} company={data?.company} onDone={() => setPrinting(null)} />}
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${editing.employeeName}'s salary` : 'Add salary'}
          submitLabel={editing._id ? 'Save changes' : 'Add to sheet'}
          initial={editing}
          derive={pick}
          onClose={() => setEditing(null)}
          onSave={save}
          summary={(form) => (
            <div className="flex items-start justify-between gap-4">
              <span className="text-ink-2">Net salary<span className="block text-[13px] text-ink-3">{money.text(sum(form, EARNED), form.currency)} earned, {money.text(sum(form, TAKEN), form.currency)} taken off</span>{(form.arrears > 0 || form.recovery > 0) && <span className="block text-[13px] text-ink-3">Includes corrections of earlier months: {[form.arrears > 0 && `${money.text(form.arrears, form.currency)} added`, form.recovery > 0 && `${money.text(form.recovery, form.currency)} taken back`].filter(Boolean).join(', ')}</span>}</span>
              <span className="text-right text-lg font-medium">{money.show(net(form), form.currency)}</span>
            </div>
          )}
          sections={[
            {
              fields: [
                { name: 'employee', label: 'Employee', wide: true, hint: 'Fills in the name, role and salary from their record', options: [['', 'Not in the employee list'], ...employees.filter((e) => e.status === 'active' || e._id === editing.employee).map((e) => [e._id, onSheet.has(e._id) && e._id !== editing.employee ? `${e.employeeName} (already on this sheet)` : e.employeeName])] },
                { name: 'employeeName', label: 'Name', required: true, maxLength: 90 },
                { name: 'role', label: 'Designation', optional: true },
                { name: 'department', label: 'Department', optional: true },
                { name: 'month', label: 'Month', type: 'month', required: true },
              ],
            },
            { title: 'Attendance, in days', fields: [number('workingDays', 'Working days'), number('presentDays', 'Present'), number('paidLeaves', 'Paid leave'), number('unpaidLeaves', 'Unpaid leave'), number('absentDays', 'Absent'), number('lateDays', 'Late')] },
            { title: 'Earnings', fields: [number('baseSalary', 'Base salary', { required: true }), number('allowance', 'Allowance'), number('bonus', 'Bonus'), number('overtime', 'Overtime')] },
            { title: 'Taken off', fields: [number('deductions', 'Deductions', { hint: 'Such as unpaid days. Prepare salaries works them out for you' }), number('advance', 'Advance'), number('loanDeduction', 'Loan'), number('tax', 'Income tax'), number('eobi', 'EOBI'), number('eobiEmployer', 'EOBI paid by the company', { hint: 'Not taken off the salary' })] },
            {
              title: 'Payment',
              fields: [
                { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
                { name: 'status', label: 'Status', options: [['draft', 'Draft'], ['pending', 'Pending'], ['paid', 'Paid'], ['hold', 'On hold']] },
                { name: 'paidDate', label: 'Paid on', type: 'date', optional: true },
                { name: 'paymentMethod', label: 'Payment method' },
                { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500 },
              ],
            },
          ]}
        />
      )}
      {failed ? (
        <LoadError what="payroll" onRetry={load} />
      ) : (
        <div className="space-y-6">
          <Stats>
            <Stat label="To pay in total" value={money.show(total(rows), 'PKR', { round: true })} note={plural(rows.length, 'person', 'people')} />
            <Stat label="Already paid" value={money.show(total(rows.filter((p) => p.status === 'paid')), 'PKR', { round: true })} note={plural(rows.length - unpaid.length, 'salary', 'salaries')} />
            <Stat label="Still to pay" value={money.show(total(unpaid), 'PKR', { round: true })} note={plural(unpaid.length, 'salary', 'salaries')} />
            <Stat label="Approval" value={run ? <StatusBadge status={run.status} /> : 'Not sent'} note={run ? <Link href="/hr?tab=requests" className="link relative">Open salary approvals</Link> : undefined} />
          </Stats>
          {data && !signedOff && <OpenPoints key={month} month={month} />}
          {!!rows.length && !!missing.length && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Not on this sheet yet: {missing.slice(0, 6).map((e) => e.employeeName).join(', ')}{missing.length > 6 ? ` and ${missing.length - 6} more` : ''}</p>}
          <Card flush>
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <SearchInput value={query} onChange={setQuery} placeholder="Search this sheet" />
              <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto">
                <option value="">Any status</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="hold">On hold</option>
              </select>
            </div>
            {!data ? (
              <Loading />
            ) : (
              <DataTable
                label={`Salary sheet for ${formatMonth(month)}`}
                rows={shown}
                columns={[
                  { label: 'Employee', cell: (p) => <Person name={p.employeeName} detail={p.role || p.department} /> },
                  { label: 'Attendance', cell: (p) => <span>{p.presentDays || 0} of {p.workingDays || 0} days{(p.absentDays > 0 || p.lateDays > 0) && <span className="block text-[13px] text-ink-3">{p.absentDays || 0} absent, {p.lateDays || 0} late</span>}</span> },
                  { label: 'Gross', right: true, cell: (p) => money.show(p.grossSalary, p.currency || 'PKR') },
                  { label: 'Taken off', right: true, cell: (p) => (sum(p, TAKEN) ? money.show(sum(p, TAKEN), p.currency || 'PKR') : '—') },
                  { label: 'Net', right: true, cell: (p) => <span className="font-medium text-ink">{money.show(p.netSalary, p.currency || 'PKR')}</span> },
                  { label: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
                ]}
                actions={(p) => (
                  <>
                    <IconButton icon={Printer} label={`Print ${p.employeeName}'s payslip`} onClick={() => setPrinting(p)} />
                    <IconButton icon={Pencil} label={`Edit ${p.employeeName}'s salary`} onClick={() => setEditing({ ...blank(month), ...p, employee: p.employee?._id || p.employee || '', paidDate: toDateInput(p.paidDate) })} />
                    <IconButton icon={Trash2} label={`Delete ${p.employeeName}'s salary`} onClick={() => remove(p)} />
                  </>
                )}
                empty={rows.length ? <Empty title="Nobody matches" /> : <Empty title={`No salaries for ${formatMonth(month)}`}>Let the ERP work out everyone&apos;s salary, check it, then send the sheet for approval.</Empty>}
              />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
