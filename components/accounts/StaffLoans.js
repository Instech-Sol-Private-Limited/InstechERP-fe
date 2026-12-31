'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { loansAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { formatMoney } from '../../lib/currency';
import { hasFullAccess } from '../../lib/roles';
import { formatMonth, localToday, shiftMonth, shortDate, thisMonth } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Person, Stat, Stats } from '../ui';
import { accountFields, useAccounts } from './money';
import StaffLoanView from './StaffLoanView';

const pkr = (n) => formatMoney(n, 'PKR');
const KIND = { advance: 'Salary advance', loan: 'Loan' };

// What is worth knowing before somebody gets more money.
function careful(form, employees, loans) {
  const salary = employees.find((e) => e._id === form.employee)?.basicSalary;
  const open = loans.filter((l) => l._id !== form._id && l.employee === form.employee && l.status === 'given' && l.left > 0);
  const monthly = Number(form.instalment || 0) + open.reduce((s, l) => s + Math.min(l.instalment, l.left), 0);
  return [
    open.length > 0 && `They still owe ${pkr(open.reduce((s, l) => s + l.left, 0))} from before.`,
    salary > 0 && monthly > salary / 2 && `Together ${pkr(monthly)} a month comes off a salary of ${pkr(salary)}, which is more than half.`,
  ].filter(Boolean);
}

function LoanForm({ loan, loans, employees, onClose, onSave }) {
  const given = loan.status === 'given';
  const salary = (id) => employees.find((e) => e._id === id)?.basicSalary;
  return (
    <RecordForm
      title={loan._id ? `Edit ${loan.employeeName}'s ${loan.kind}` : 'Advance or loan'}
      description={given ? 'It is paid out, so only the monthly amount can still change' : undefined}
      submitLabel={loan._id ? 'Save changes' : 'Add'}
      initial={{ employee: '', kind: 'advance', amount: '', instalment: '', startMonth: thisMonth(), reason: '', ...loan }}
      // An advance is normally taken back at once, a loan bit by bit.
      derive={(patch, form) => (patch.amount !== undefined && (patch.kind || form.kind) === 'advance' && (!form.instalment || form.instalment === form.amount) ? { instalment: patch.amount } : {})}
      onClose={onClose}
      onSave={onSave}
      summary={(form) => careful(form, employees, loans).map((text) => <p key={text} className="rounded-lg bg-warn-tint px-3 py-2.5 text-warn [&+p]:mt-2">{text}</p>)}
      sections={(form) => [{ fields: [
        !loan._id && { name: 'employee', label: 'Who', required: true, wide: true, options: [['', 'Choose someone'], ...employees.map((e) => [e._id, e.employeeName])], hint: salary(form.employee) ? `Salary ${pkr(salary(form.employee))} a month` : undefined },
        !given && { name: 'kind', label: 'What it is', options: Object.entries(KIND) },
        !given && { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true },
        { name: 'instalment', label: 'Taken back each month (PKR)', type: 'number', required: true },
        !given && { name: 'startMonth', label: 'Taken back from', type: 'month', required: true, min: shiftMonth(thisMonth(), -1) },
        !given && { name: 'reason', label: 'Reason', type: 'textarea', wide: true, optional: true, maxLength: 300 },
      ].filter(Boolean) }]}
    />
  );
}

function GiveForm({ loan, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title={`Pay out to ${loan.employeeName}`}
      description={`${pkr(loan.amount)}, taken back from ${formatMonth(loan.startMonth)}`}
      submitLabel="Mark as paid out"
      initial={{ givenOn: localToday(), account: '', accountAmount: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [{ name: 'givenOn', label: 'Paid out on', type: 'date', required: true, wide: true, max: localToday() }, ...accountFields(accounts, form, 'PKR')] }]}
    />
  );
}

function RepayForm({ loan, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title={`${loan.employeeName} pays back`}
      description={`${pkr(loan.left)} is left. This is for cash or a transfer, not for what comes off a salary`}
      submitLabel="Save"
      initial={{ amount: loan.left, day: localToday(), account: '', accountAmount: '', note: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true, min: 1, max: loan.left },
        { name: 'day', label: 'Paid back on', type: 'date', required: true, min: loan.givenOn, max: localToday() },
        ...accountFields(accounts, form, 'PKR', 'Into'),
        { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 300 },
      ] }]}
    />
  );
}

const state = (l) => ({ waiting: ['warn', 'Waiting for approval'], approved: ['info', 'Approved, to pay out'], rejected: ['bad', 'Not approved'], given: l.left > 0 ? ['plain', 'Being repaid'] : l.writtenOff?.amount ? ['plain', 'Rest written off'] : ['good', 'Repaid'] })[l.status];

export default function StaffLoans() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(loansAPI.list);
  const [editing, setEditing] = useState(null);
  const [giving, setGiving] = useState(null);
  const [open, setOpen] = useState(null);
  const [repaying, setRepaying] = useState(null);
  useAddParam(() => setEditing({}), !!data);
  if (failed) return <LoadError what="advances and loans" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { loans, employees } = data;
  const given = loans.filter((l) => l.status === 'given');
  const mayDecide = (l) => l.status === 'waiting' && hasFullAccess(user) && (user.role === 'superadmin' || user.employee !== l.employee);
  const saved = (message) => { toast.success(message); run(async () => {}); };
  const answer = async (l, decision) => {
    const comment = decision === 'rejected' ? await confirm({ title: `Reject this ${l.kind}?`, body: `${l.employeeName}, ${pkr(l.amount)}`, action: 'Reject', input: { label: 'Why (Accounts sees this)', required: true } }) : '';
    if (comment !== null) run(() => loansAPI.answer(l._id, { decision, comment }), decision === 'approved' ? 'Approved' : 'Rejected');
  };
  const remove = async (l) => {
    if (await confirm({ title: `Delete ${l.employeeName}'s ${l.kind}?`, body: 'It has not been paid out, so nothing else changes.' })) run(() => loansAPI.delete(l._id), 'Deleted');
  };
  const viewing = loans.find((l) => l._id === open);
  const undo = async (l, part) => {
    if (await confirm({ title: 'Delete this repayment?', body: `${pkr(part.amount)} on ${shortDate(part.day)}. The bank balance changes too.` })) run(() => loansAPI.undoRepay(l._id, part.id), 'Deleted');
  };
  const writeOff = async (l) => {
    const reason = await confirm({ title: `Write off ${pkr(l.left)}?`, body: `${l.employeeName} no longer has to pay it back, and the company takes the loss. This cannot be undone.`, action: 'Write off', input: { label: 'Why', required: true } });
    if (reason) run(() => loansAPI.writeOff(l._id, reason), 'Written off');
  };
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Advance or loan</button>;
  return (
    <>
      {editing && <LoanForm loan={editing} loans={loans} employees={employees} onClose={() => setEditing(null)} onSave={async (form) => { await (editing._id ? loansAPI.update(editing._id, form) : loansAPI.create(form)); saved(editing._id ? 'Saved' : 'Added'); }} />}
      {giving && <GiveForm loan={giving} onClose={() => setGiving(null)} onSave={async (form) => { await loansAPI.give(giving._id, form); saved('Marked as paid out'); }} />}
      {viewing && !repaying && <StaffLoanView loan={viewing} busy={busy} mayWriteOff={hasFullAccess(user) && (user.role === 'superadmin' || user.employee !== viewing.employee)} onClose={() => setOpen(null)} onRepay={() => setRepaying(viewing)} onUndo={(part) => undo(viewing, part)} onWriteOff={() => writeOff(viewing)} />}
      {repaying && <RepayForm loan={repaying} onClose={() => setRepaying(null)} onSave={async (form) => { await loansAPI.repay(repaying._id, form); saved('Saved'); }} />}
      <PageHeader title="Advances and loans" description="Preparing salaries takes the monthly amount off by itself, until it is repaid" actions={add} />
      <div className="space-y-6">
        {!!given.length && (
          <Stats columns={2}>
            <Stat label="Staff still owe" value={pkr(given.reduce((s, l) => s + l.left, 0))} />
            <Stat label="Taken back each month" value={pkr(given.filter((l) => l.left > 0).reduce((s, l) => s + Math.min(l.instalment, l.left), 0))} />
          </Stats>
        )}
        <Card flush>
          <DataTable
            label="Advances and loans"
            rows={loans}
            onOpen={(l) => setOpen(l._id)}
            columns={[
              { label: 'Who', cell: (l) => <Person name={l.employeeName} detail={[KIND[l.kind], l.reason].filter(Boolean).join(', ')} /> },
              { label: 'Status', cell: (l) => <span><Badge tone={state(l)[0]} dot>{state(l)[1]}</Badge>{l.status === 'rejected' && <span className="mt-1 block break-words text-[13px] text-bad">{l.comment}</span>}{l.givenOn && <span className="mt-0.5 block text-[13px] text-ink-3">Paid out {shortDate(l.givenOn)}</span>}</span> },
              { label: 'Each month', right: true, cell: (l) => <span className="whitespace-nowrap">{pkr(l.instalment)}<span className="block text-[13px] text-ink-3">from {formatMonth(l.startMonth, 'short')}</span></span> },
              { label: 'Amount', right: true, cell: (l) => <span className="whitespace-nowrap font-medium text-ink">{pkr(l.amount)}</span> },
              { label: 'Left', right: true, cell: (l) => (l.status === 'given' ? <span className="whitespace-nowrap">{pkr(l.left)}</span> : '—') },
            ]}
            actions={(l) => (
              <>
                {mayDecide(l) && <><button type="button" disabled={busy} onClick={() => answer(l, 'rejected')} className="btn-quiet btn-sm">Reject</button><button type="button" disabled={busy} onClick={() => answer(l, 'approved')} className="btn-primary btn-sm">Approve</button></>}
                {l.status === 'approved' && <button type="button" onClick={() => setGiving(l)} className="btn-secondary btn-sm">Pay out</button>}
                {(['waiting', 'rejected'].includes(l.status) || (l.status === 'given' && l.left > 0)) && <IconButton icon={Pencil} label={`Edit ${l.employeeName}'s ${l.kind}`} onClick={() => setEditing(l)} />}
                {l.status !== 'given' && <IconButton icon={Trash2} label={`Delete ${l.employeeName}'s ${l.kind}`} disabled={busy} onClick={() => remove(l)} />}
              </>
            )}
            empty={<Empty title="No advances or loans">When someone needs money early, add it here. The Operations Manager approves it, and their next salaries are lower.</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
