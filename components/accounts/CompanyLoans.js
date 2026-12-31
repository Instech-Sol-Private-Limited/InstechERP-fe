'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { borrowingAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { LENDER_KINDS } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { hasFullAccess } from '../../lib/roles';
import { localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';
import { accountFields, useAccounts } from './money';

const KIND = Object.fromEntries(LENDER_KINDS);
const PLANS = [['monthly', 'A fixed amount every month'], ['once', 'All at once on one day'], ['open', 'No date agreed']];
const money = (l, n) => formatMoney(n, l.currency);

function LoanForm({ loan, onClose, onSave }) {
  const active = loan.status === 'active';
  return (
    <RecordForm
      title={loan._id ? `Edit the loan from ${loan.lender}` : 'Company loan'}
      description={active ? 'The money is in, so only how it is repaid can still change' : 'Money the company borrows and has to pay back'}
      submitLabel={loan._id ? 'Save changes' : 'Add'}
      initial={{ lender: '', kind: 'bank', currency: 'PKR', amount: '', rate: '', plan: 'monthly', instalment: '', link: '', note: '', opening: false, ...loan, startedOn: loan.startedOn || '', dueOn: loan.dueOn || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        !active && { fields: [
          { name: 'opening', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.opening} onChange={(e) => set({ opening: e.target.checked })} /> We already have this loan, the money came in earlier</label> },
          { name: 'lender', label: 'From whom', required: true, maxLength: 120, placeholder: 'Meezan Bank' },
          { name: 'kind', label: 'Who that is', options: LENDER_KINDS },
          { name: 'amount', label: form.opening ? 'Still to repay' : 'Amount', type: 'number', required: true, min: 1 },
          { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
          form.opening && { name: 'startedOn', label: 'On which day was this much left', type: 'date', required: true, max: localToday(), wide: true },
        ] },
        { title: 'Paying it back', fields: [
          { name: 'plan', label: 'How', options: PLANS, wide: true },
          form.plan === 'monthly' && { name: 'instalment', label: `Each month, with interest (${form.currency})`, type: 'number', required: true, min: 1 },
          form.plan !== 'open' && { name: 'dueOn', label: form.plan === 'monthly' ? 'Next payment' : 'Due on', type: 'date', required: true },
          { name: 'rate', label: 'Interest or profit, % a year', type: 'number', max: 100, optional: true, hint: 'Leave empty if there is none' },
        ] },
        { fields: [
          { name: 'link', label: 'Link to the agreement', type: 'url', wide: true, optional: true, maxLength: 500 },
          { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500 },
        ] },
      ].filter(Boolean)}
    />
  );
}

function ReceiveForm({ loan, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title={`Money from ${loan.lender}`}
      description={money(loan, loan.amount)}
      submitLabel="Money is in"
      initial={{ day: localToday(), account: '', accountAmount: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [{ name: 'day', label: 'Came in on', type: 'date', required: true, wide: true, max: localToday() }, ...accountFields(accounts, form, loan.currency, 'Into').map((f) => ({ ...f, required: true }))] }]}
    />
  );
}

function PayForm({ loan, onClose, onSave }) {
  const accounts = useAccounts();
  const total = (form) => Number(form.principal || 0) + Number(form.interest || 0);
  return (
    <RecordForm
      title={`Pay ${loan.lender}`}
      description={`${money(loan, loan.left)} is left`}
      submitLabel="Save payment"
      initial={{ day: localToday(), principal: loan.next?.principal ?? '', interest: loan.interestNow || '', account: '', accountAmount: '', note: '' }}
      onClose={onClose}
      onSave={onSave}
      summary={(form) => <div className="flex items-baseline justify-between"><span className="text-ink-2">Paid in total</span><span className="text-lg font-medium">{money(loan, total(form))}</span></div>}
      sections={(form) => [{ fields: [
        { name: 'principal', label: `Of the loan itself (${loan.currency})`, type: 'number', required: true, max: loan.left, hint: `${money(loan, Math.max(loan.left - Number(form.principal || 0), 0))} is left after this` },
        { name: 'interest', label: `Interest (${loan.currency})`, type: 'number', optional: true, hint: loan.rate ? 'An estimate. Use what the lender says' : undefined },
        { name: 'day', label: 'Paid on', type: 'date', required: true, wide: true, max: localToday() },
        ...accountFields(accounts, form, loan.currency).map((f) => ({ ...f, required: true })),
        { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 200 },
      ] }]}
    />
  );
}

function LoanView({ loan: l, busy, onClose, onUndo }) {
  const interest = l.payments.reduce((s, p) => s + p.interest, 0);
  const rows = [
    ['Lender', KIND[l.kind]],
    [l.opening ? 'Left at the start' : 'Borrowed', `${money(l, l.amount)}${l.startedOn ? ` on ${shortDate(l.startedOn)}` : ''}`],
    ['Still to repay', money(l, l.left)],
    ['Interest', l.rate ? `${l.rate}% a year` : 'None'],
    ['Interest paid', interest ? money(l, interest) : ''],
    ['Next payment', l.left > 0 && l.next ? `${money(l, l.next.principal + l.next.interest)} on ${shortDate(l.next.due)}` : ''],
    ['Last payment', l.plan === 'monthly' && l.lastOn ? `Expected ${shortDate(l.lastOn)}` : ''],
    ['Agreement', l.link && <a href={l.link} target="_blank" rel="noreferrer" className="link">Open</a>],
    ['Note', l.note],
    ['Added by', l.createdBy?.name],
    ['Approved by', l.status !== 'waiting' && l.status !== 'rejected' ? l.decidedBy?.name : ''],
  ];
  return (
    <SidePanel title={`Loan from ${l.lender}`} onClose={onClose}>
      <dl className="divide-y divide-line">
        {rows.filter(([, value]) => value).map(([label, value]) => <div key={label} className="grid grid-cols-[130px_1fr] gap-4 py-2.5"><dt className="text-ink-3">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}
      </dl>
      {l.status === 'active' && (
        <>
          <h3 className="mb-2 mt-6 font-semibold">Payments</h3>
          {l.payments.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {[...l.payments].reverse().map((p, i) => (
                <li key={p._id} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0"><span className="block font-medium">{shortDate(p.date)}</span><span className="block break-words text-[13px] text-ink-3">{[p.from?.name, p.interest > 0 && `${money(l, p.interest)} interest`, p.note].filter(Boolean).join(', ')}</span></span>
                  <span className="flex shrink-0 items-center gap-1 font-medium">{money(l, p.value + p.interest)}{i === 0 && <IconButton icon={Trash2} label="Delete the last payment" disabled={busy} onClick={() => onUndo(p)} />}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-3">No payments yet.</p>}
        </>
      )}
    </SidePanel>
  );
}

const state = (l) => {
  if (l.status !== 'active') return { waiting: ['warn', 'Waiting for approval'], approved: ['info', 'Approved, money not in yet'], rejected: ['bad', 'Not approved'] }[l.status];
  return !l.left ? ['good', 'Repaid'] : l.late ? ['bad', 'Payment is late'] : ['plain', 'Being repaid'];
};

export default function CompanyLoans() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(borrowingAPI.list);
  const [form, setForm] = useState(null); // { kind, loan }
  const [open, setOpen] = useState(null);
  useAddParam(() => setForm({ kind: 'edit', loan: {} }), !!data);
  if (failed) return <LoadError what="company loans" onRetry={load} />;
  if (!data) return <PageLoading />;
  const decides = hasFullAccess(user);
  const active = data.filter((l) => l.status === 'active' && l.left > 0);
  const viewing = data.find((l) => l._id === open);
  // Rupees and dollars are never added up here; the balance sheet does that.
  const each = (of) => ['PKR', 'USD'].map((c) => [c, active.filter((l) => l.currency === c).reduce((s, l) => s + of(l), 0)]).filter(([c, n]) => n || c === 'PKR').map(([c, n]) => formatMoney(n, c)).join(' and ');
  const save = (call, message) => async (values) => {
    await call(values);
    toast.success(message);
    run(async () => {});
  };
  const answer = async (l, decision) => {
    const comment = decision === 'rejected'
      ? await confirm({ title: 'Reject this loan?', body: `${l.lender}, ${money(l, l.amount)}`, action: 'Reject', input: { label: 'Why (Accounts sees this)', required: true } })
      : (await confirm({ title: `Approve borrowing ${money(l, l.amount)}?`, body: `From ${l.lender}${l.rate ? `, at ${l.rate}% a year` : ', without interest'}.`, action: 'Approve', danger: false })) && '';
    if (comment !== null) run(() => borrowingAPI.answer(l._id, { decision, comment }), decision === 'approved' ? 'Approved' : 'Rejected');
  };
  const remove = async (l) => {
    if (await confirm({ title: `Delete the loan from ${l.lender}?`, body: l.status === 'active' && !l.opening ? 'The money that came in is taken off the bank account too.' : 'Only possible while nothing was paid on it.' })) run(() => borrowingAPI.delete(l._id), 'Deleted');
  };
  const undo = async (l, p) => {
    if (await confirm({ title: 'Delete this payment?', body: `${money(l, p.value + p.interest)} on ${shortDate(p.date)}. The loan and the bank balance go back to how they were.` })) run(() => borrowingAPI.undoPay(l._id, p._id), 'Payment deleted');
  };
  const close = () => setForm(null);
  const { kind, loan } = form || {};
  return (
    <>
      {viewing && !form && <LoanView loan={viewing} busy={busy} onClose={() => setOpen(null)} onUndo={(p) => undo(viewing, p)} />}
      {kind === 'edit' && <LoanForm loan={loan} onClose={close} onSave={save((f) => (loan._id ? borrowingAPI.update(loan._id, f) : borrowingAPI.create(f)), loan._id ? 'Saved' : 'Added')} />}
      {kind === 'receive' && <ReceiveForm loan={loan} onClose={close} onSave={save((f) => borrowingAPI.receive(loan._id, f), 'The loan is running')} />}
      {kind === 'pay' && <PayForm loan={loan} onClose={close} onSave={save((f) => borrowingAPI.pay(loan._id, f), 'Payment saved')} />}
      <PageHeader title="Company loans" description="Money the company borrowed. Only the interest counts as an expense" actions={<button type="button" onClick={() => setForm({ kind: 'edit', loan: {} })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Company loan</button>} />
      <div className="space-y-6">
        {!!active.length && (
          <Stats columns={2}>
            <Stat label="The company still owes" value={each((l) => l.left)} />
            <Stat label="To pay each month" value={each((l) => (l.plan === 'monthly' ? Math.min(l.instalment, l.left + (l.interestNow || 0)) : 0))} />
          </Stats>
        )}
        <Card flush>
          <DataTable
            label="Company loans"
            rows={data}
            onOpen={(l) => setOpen(l._id)}
            columns={[
              { label: 'From', cell: (l) => <span><span className="block break-words font-medium">{l.lender}</span><span className="block text-[13px] text-ink-3">{KIND[l.kind]}{l.rate ? `, ${l.rate}% a year` : ''}</span></span> },
              { label: 'Status', cell: (l) => <span><Badge tone={state(l)[0]} dot>{state(l)[1]}</Badge>{l.status === 'rejected' && <span className="mt-1 block break-words text-[13px] text-bad">{l.comment}</span>}</span> },
              { label: 'Next payment', cell: (l) => (l.status === 'active' && l.next ? <span className="whitespace-nowrap">{money(l, l.next.principal + l.next.interest)}<span className={`block text-[13px] ${l.late ? 'text-bad' : 'text-ink-3'}`}>{shortDate(l.next.due)}</span></span> : '—') },
              { label: 'Borrowed', right: true, cell: (l) => <span className="whitespace-nowrap">{money(l, l.amount)}</span> },
              { label: 'Left', right: true, cell: (l) => (l.status === 'active' ? <span className="whitespace-nowrap font-medium text-ink">{money(l, l.left)}</span> : '—') },
            ]}
            actions={(l) => (
              <>
                {l.status === 'waiting' && decides && <><button type="button" disabled={busy} onClick={() => answer(l, 'rejected')} className="btn-quiet btn-sm">Reject</button><button type="button" disabled={busy} onClick={() => answer(l, 'approved')} className="btn-primary btn-sm">Approve</button></>}
                {l.status === 'approved' && <button type="button" onClick={() => setForm({ kind: 'receive', loan: l })} className="btn-secondary btn-sm">Money is in</button>}
                {l.status === 'active' && l.left > 0 && <button type="button" onClick={() => setForm({ kind: 'pay', loan: l })} className="btn-secondary btn-sm">Add payment</button>}
                {(['waiting', 'rejected'].includes(l.status) || (l.status === 'active' && l.left > 0)) && <IconButton icon={Pencil} label={`Edit the loan from ${l.lender}`} onClick={() => setForm({ kind: 'edit', loan: l })} />}
                {(l.status !== 'active' || (decides && !l.payments.length)) && <IconButton icon={Trash2} label={`Delete the loan from ${l.lender}`} disabled={busy} onClick={() => remove(l)} />}
              </>
            )}
            empty={<Empty title="No company loans">Add money the company borrows from a bank, an owner or somebody else. The ERP keeps track of what is left and when to pay.</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
