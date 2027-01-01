'use client';

import { useEffect, useState } from 'react';
import { Check, Download, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';
import { approvalsAPI, correctionsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { usePageExport } from '../../hooks/usePageExport';
import { formatMoney } from '../../lib/currency';
import { formatDay, formatMonth, plural, statusLabel, thisMonth } from '../../lib/people';
import { clock, correctionReason, hours } from '../../lib/requests';
import { runsAccounts, runsHr } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import RecordForm from '../RecordForm';
import Change from '../requests/Change';
import { Badge, BarList, Card, DataTable, Empty, LoadError, Loading, PageHeader, Person, Stat, Stats } from '../ui';

const nameOf = (c) => c.employee?.employeeName || 'Former employee';
const approver = (c) => c.steps.filter((s) => s.status === 'approved').map((s) => s.by?.name || 'a former user').join(', ');
const tally = (rows, label) => Object.entries(rows.reduce((n, r) => ({ ...n, [label(r)]: (n[label(r)] || 0) + 1 }), {})).map(([text, value]) => ({ label: text, value }));
const PAY = { waiting: ['warn', 'Pay to check'], added: ['good', 'Pay added'], nothing: ['plain', 'No pay owed'] };

function PayForm({ correction: c, onClose, onSave }) {
  return (
    <RecordForm
      title={`Add pay for ${nameOf(c)}`}
      description={`${formatDay(c.date)} is now corrected, but the ${formatMonth(c.date.slice(0, 7))} salary was already made`}
      submitLabel="Add to the next salary"
      initial={{ amount: c.suggested || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [{ name: 'amount', label: 'Amount', type: 'number', required: true, wide: true, hint: c.suggested ? 'Suggested: one day of salary, at most what was taken off that month' : 'Nothing was taken off that month, so check first whether anything is owed' }] }]}
    />
  );
}

// Every approved change to attendance, for HR and Accounts.
export default function CorrectionsPanel() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const exportPage = usePageExport();
  const [month, setMonth] = useState(thisMonth());
  const { data, failed, busy, load, run } = useRecords(() => correctionsAPI.report(month));
  const [paying, setPaying] = useState(null);
  const [rules, setRules] = useState(false);
  useEffect(() => { load(); }, [month, load]);
  // An answer for another month is still on its way.
  const report = data?.month === month ? data : null;
  if (failed) return <LoadError what="the corrections" onRetry={load} />;
  const rows = report?.rows || [];
  const fresh = rows.filter((r) => !r.checkedAt);
  const download = () => exportPage(`attendance corrections in ${month}`, `attendance-corrections-${month}.csv`, [
    ['Employee', 'Department', 'Day', 'Recorded status', 'Recorded in', 'Recorded out', 'Corrected in', 'Corrected out', 'Half day', 'Reason', 'Explanation', 'Approved by', 'Checked by'],
    ...rows.map((r) => [nameOf(r), r.employee?.department, r.date, statusLabel(r.before?.status || 'no_record'), clock(r.before?.checkIn), clock(r.before?.checkOut), clock(r.checkIn), clock(r.checkOut), r.halfDay ? 'Yes' : 'No', correctionReason(r.reason), r.note, approver(r), r.checkedBy?.name]),
  ]);
  const takeBack = async (r) => {
    const comment = await confirm({ title: `Take back ${nameOf(r)}'s correction?`, body: `${formatDay(r.date)} goes back to what was recorded: ${statusLabel(r.before?.status || 'no_record')}, ${hours(r.before?.checkIn, r.before?.checkOut)}.`, action: 'Take back', input: { label: 'Reason (they see this)', required: true } });
    if (comment) await run(() => approvalsAPI.decide('attendance', r._id, { decision: 'rejected', comment }), 'Correction taken back');
  };
  const owesNothing = async (r) => {
    if (await confirm({ title: 'Is no pay owed for this day?', body: `${nameOf(r)}, ${formatDay(r.date)}`, action: 'No pay owed', danger: false })) await run(() => correctionsAPI.pay(r._id, { nothing: true }), 'Marked as no pay owed');
  };
  return (
    <>
      <PageHeader
        title="Attendance corrections"
        description="Days that were changed after approval. What was recorded first is always kept"
        actions={(
          <>
            {runsHr(user) && <button type="button" disabled={!report} onClick={() => setRules(true)} className="btn-quiet"><SlidersHorizontal size={16} strokeWidth={1.5} /> Rules</button>}
            <button type="button" disabled={!rows.length} onClick={download} className="btn-secondary"><Download size={16} strokeWidth={1.5} /> Download CSV</button>
          </>
        )}
      />
      {rules && (
        <RecordForm
          title="Rules for corrections"
          initial={{ correctionDays: report.rules.correctionDays, correctionLimit: report.rules.correctionLimit }}
          onClose={() => setRules(false)}
          onSave={async (form) => { await correctionsAPI.saveRules(form); toast.success('Rules saved'); load(); }}
          sections={[{ fields: [
            { name: 'correctionDays', label: 'Days back an employee can ask', type: 'number', min: 1, step: 1, required: true },
            { name: 'correctionLimit', label: 'Corrections a month, each person', type: 'number', step: 1, required: true, hint: '0 means no limit. Device problems never count' },
          ] }]}
        />
      )}
      {paying && <PayForm correction={paying} onClose={() => setPaying(null)} onSave={async (form) => { const res = await correctionsAPI.pay(paying._id, form); const on = res.data.data.month; toast.success(on ? `Added to the ${formatMonth(on)} salary` : 'Added to their next salary'); load(); }} />}
      <div className="space-y-6">
        {!!report?.unsettled.length && (
          <Card title="Salary was already made" description={runsAccounts(user) ? 'These days were corrected later. Decide whether pay is owed' : 'These days were corrected later. Accounts decides whether pay is owed'} flush>
            <ul className="divide-y divide-line border-t border-line">
              {report.unsettled.map((r) => (
                <li key={r._id} className="flex flex-wrap items-start justify-between gap-4 bg-warn-tint/50 px-5 py-4">
                  <div><p className="font-medium">{nameOf(r)}, {formatDay(r.date)}</p><Change request={r} /></div>
                  {runsAccounts(user) && <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => owesNothing(r)} className="btn-secondary btn-sm">No pay owed</button><button type="button" disabled={busy} onClick={() => setPaying(r)} className="btn-primary btn-sm">Add pay</button></div>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <MonthPicker value={month} onChange={setMonth} max={thisMonth()} />
        {!report ? <Card flush><Loading /></Card> : (
          <>
            <Stats>
              <Stat label="Days corrected" value={rows.length} />
              <Stat label="Not checked yet" value={fresh.length} />
              <Stat label="Still waiting for approval" value={report.open} />
              <Stat label="Because of the device" value={rows.filter((r) => r.reason === 'device').length} />
            </Stats>
            <Card title="Corrected days" action={!!fresh.length && <button type="button" disabled={busy} onClick={() => run(() => correctionsAPI.checked(fresh.map((r) => r._id)), 'Marked as checked')} className="btn-secondary btn-sm"><Check size={16} strokeWidth={1.5} /> Mark all as checked</button>} flush>
              <DataTable
                label={`Corrections in ${formatMonth(month)}`}
                rows={rows}
                columns={[
                  { label: 'Employee', cell: (r) => <Person name={nameOf(r)} detail={formatDay(r.date)} /> },
                  { label: 'Change', cell: (r) => <Change request={r} /> },
                  { label: 'Reason', cell: (r) => <span className="block max-w-xs break-words">{correctionReason(r.reason)}{r.note && <span className="block text-[13px] text-ink-3">{r.note}</span>}{r.link && <a href={r.link} target="_blank" rel="noreferrer" className="link text-[13px]">Open proof</a>}</span> },
                  { label: 'Approved by', cell: approver },
                  { label: 'Checked', cell: (r) => <span className="flex flex-col items-end gap-1 md:items-start">{r.checkedAt ? <span>{r.checkedBy?.name || 'Former user'}</span> : <Badge tone="warn" dot>New</Badge>}{PAY[r.pay.state] && <Badge tone={PAY[r.pay.state][0]}>{PAY[r.pay.state][1]}</Badge>}</span> },
                ]}
                actions={(r) => r.canWithdraw && <button type="button" disabled={busy} onClick={() => takeBack(r)} className="btn-quiet btn-sm">Take back</button>}
                empty={<Empty title={`No corrections in ${formatMonth(month)}`}>Approved corrections are listed here by the day they change.</Empty>}
              />
            </Card>
            {!!rows.length && (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Reasons"><BarList rows={tally(rows, (r) => correctionReason(r.reason))} format={(n) => plural(n, 'day')} /></Card>
                <Card title="People"><BarList rows={tally(rows, nameOf)} format={(n) => plural(n, 'day')} /></Card>
              </div>
            )}
            {!!report.adjustments.length && (
              <Card title="Waiting for the next salary" description="Approved amounts, added when that salary is prepared" flush>
                <ul className="divide-y divide-line border-t border-line">
                  {report.adjustments.map((a) => <li key={a._id} className="flex flex-wrap justify-between gap-3 px-5 py-3"><span>{a.employee?.employeeName || 'Former employee'}<span className="text-ink-3">, for {formatMonth(a.month)}</span></span><span className="font-medium">{formatMoney(a.amount, a.currency)} {a.side === 'add' ? 'to add' : 'to take back'}</span></li>)}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </>
  );
}
