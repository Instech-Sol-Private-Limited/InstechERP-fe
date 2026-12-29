'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { settlementsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { EXIT_REASONS, nameIn } from '../../lib/hr';
import { hasFullAccess } from '../../lib/roles';
import { formatDay, localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import Printable, { printAs } from '../Printable';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Person } from '../ui';
import { accountFields, useAccounts } from './money';

const base = '/accounts?tab=settlements';
const pkr = (n) => formatMoney(n, 'PKR');
const STATE = { draft: ['info', 'Draft'], waiting: ['warn', 'Waiting for approval'], approved: ['info', 'Approved, to pay'], paid: ['good', 'Paid'] };
export const SettlementBadge = ({ status }) => <Badge tone={STATE[status][0]} dot>{STATE[status][1]}</Badge>;

function LineForm({ line, onClose, onSave }) {
  return (
    <RecordForm
      title={line.label ? 'Edit line' : 'Add line'}
      submitLabel="Save"
      initial={{ side: 'add', label: '', detail: '', amount: '', ...line }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'label', label: 'What it is', required: true, wide: true, maxLength: 120, placeholder: 'Bonus, unreturned laptop' },
        { name: 'side', label: 'Paid or taken off', options: [['add', 'Paid to them'], ['take', 'Taken off']] },
        { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true },
        { name: 'detail', label: 'How it was worked out', type: 'textarea', wide: true, optional: true, maxLength: 300 },
      ] }]}
    />
  );
}

function PayForm({ settlement: s, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title={`Pay ${s.employeeName}`}
      description={s.net > 0 ? pkr(s.net) : 'Nothing has to be paid to them'}
      submitLabel="Mark as paid"
      initial={{ paidOn: localToday(), account: '', accountAmount: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [{ name: 'paidOn', label: s.net > 0 ? 'Paid on' : 'Settled on', type: 'date', required: true, wide: true, max: localToday() }, ...(s.net > 0 ? accountFields(accounts, form, 'PKR') : [])] }]}
    />
  );
}

const totals = (lines) => ['add', 'take'].map((side) => lines.filter((l) => l.side === side).reduce((t, l) => t + l.amount, 0));

function Statement({ settlement: s }) {
  const [paid, taken] = totals(s.lines);
  const part = (side, title, total) => (
    <section className="mt-6">
      <h2 className="border-b border-line-2 pb-2">{title}</h2>
      {s.lines.filter((l) => l.side === side).map((l, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className="flex justify-between gap-6 border-b border-line py-2"><span>{l.label}{l.detail && <span className="block text-[13px] text-ink-3">{l.detail}</span>}</span><span>{pkr(l.amount)}</span></div>
      ))}
      <div className="flex justify-between py-2 font-medium"><span>Total</span><span>{pkr(total)}</span></div>
    </section>
  );
  return (
    <article className="text-sm text-ink">
      <h1 className="font-display text-2xl">Final settlement</h1>
      <p className="mt-2 font-medium">{s.employeeName}</p>
      <p className="text-ink-2">{[s.designation, `last working day ${formatDay(s.lastDay)}`, `monthly salary ${pkr(s.basicSalary)}`].filter(Boolean).join(', ')}</p>
      {part('add', 'Paid to the employee', paid)}
      {part('take', 'Taken off', taken)}
      <div className="mt-4 flex justify-between border-t-2 border-ink pt-3 text-base font-medium"><span>{s.net < 0 ? 'The employee owes' : 'To pay'}</span><span>{pkr(Math.abs(s.net))}</span></div>
      {s.note && <p className="mt-4 whitespace-pre-line">{s.note}</p>}
      <div className="mt-20 grid grid-cols-2 gap-12">{['For the company', 'Employee: received in full'].map((t) => <p key={t} className="border-t border-ink pt-2 text-[13px]">{t}, date</p>)}</div>
    </article>
  );
}

function SettlementView({ settlement: s, busy, run, onGone }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [line, setLine] = useState(null);
  const [paying, setPaying] = useState(false);
  const own = user.role !== 'superadmin' && user.employee === s.employee;
  const draft = s.status === 'draft' && !own;
  const decides = hasFullAccess(user) && !own;
  const [paid, taken] = totals(s.lines);
  const saveLines = (lines) => settlementsAPI.update(s._id, { lines });

  const recalculate = async () => {
    if (await confirm({ title: 'Work it out again?', body: 'Your own changes to the lines are replaced.', action: 'Work out again', danger: false })) run(() => settlementsAPI.recalculate(s._id), 'Worked out again');
  };
  const removeLine = async (index) => {
    if (await confirm({ title: `Remove ${s.lines[index].label}?`, body: pkr(s.lines[index].amount), action: 'Remove' })) run(() => saveLines(s.lines.filter((_, i) => i !== index)), 'Line removed');
  };
  const remove = async () => {
    if ((await confirm({ title: 'Delete this draft?', body: 'You can work it out again later.' })) && (await run(() => settlementsAPI.delete(s._id), 'Draft deleted'))) onGone();
  };
  const send = async () => {
    if (await confirm({ title: 'Send for approval?', body: `${s.employeeName}, ${pkr(s.net)}. The Operations Manager has the last word.`, action: 'Send', danger: false })) run(() => settlementsAPI.send(s._id), 'Sent for approval');
  };
  const answer = async (decision) => {
    const comment = decision === 'rejected'
      ? await confirm({ title: 'Send it back?', body: 'Accounts can change it and send it again.', action: 'Send back', input: { label: 'What should change', required: true } })
      : (await confirm({ title: `Approve ${pkr(s.net)}?`, body: `The final settlement of ${s.employeeName}.`, action: 'Approve', danger: false })) && '';
    if (comment === null) return;
    run(() => settlementsAPI.answer(s._id, { decision, comment }), decision === 'approved' ? 'Approved' : 'Sent back');
  };

  const Part = ({ side, title, total }) => (
    <Card title={title} flush>
      <ul className="divide-y divide-line border-t border-line">
        {s.lines.map((l, i) => l.side === side && (
          // eslint-disable-next-line react/no-array-index-key
          <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="min-w-0"><p className="break-words font-medium">{l.label}</p>{l.detail && <p className="break-words text-[13px] text-ink-3">{l.detail}</p>}</div>
            <div className="flex shrink-0 items-center gap-1"><span className="whitespace-nowrap">{pkr(l.amount)}</span>{draft && <><IconButton icon={Pencil} label={`Edit ${l.label}`} onClick={() => setLine({ ...l, index: i })} /><IconButton icon={Trash2} label={`Remove ${l.label}`} disabled={busy} onClick={() => removeLine(i)} /></>}</div>
          </li>
        ))}
        <li className="flex justify-between bg-canvas px-5 py-3 font-medium"><span>Total</span><span>{pkr(total)}</span></li>
      </ul>
    </Card>
  );

  return (
    <>
      {line && (
        <LineForm
          line={line}
          onClose={() => setLine(null)}
          onSave={async ({ side, label, detail, amount }) => {
            const next = { kind: line.kind || 'other', side, label, detail, amount: Number(amount) };
            await saveLines(line.index === undefined ? [...s.lines, next] : s.lines.map((l, i) => (i === line.index ? next : l)));
            toast.success('Saved');
            run(async () => {});
          }}
        />
      )}
      {paying && <PayForm settlement={s} onClose={() => setPaying(false)} onSave={async (form) => { await settlementsAPI.pay(s._id, form); toast.success('Settlement paid'); run(async () => {}); }} />}
      <Printable><Statement settlement={s} /></Printable>
      <PageHeader
        title={s.employeeName}
        back={{ href: base, label: 'Final settlements' }}
        description={`${s.designation ? `${s.designation}. ` : ''}Last working day ${formatDay(s.lastDay)}. Salary ${pkr(s.basicSalary)} a month`}
        actions={
          <>
            <SettlementBadge status={s.status} />
            {draft && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}
            {draft && <button type="button" disabled={busy} onClick={recalculate} className="btn-quiet">Work out again</button>}
            <button type="button" onClick={() => printAs(`Final settlement ${s.employeeName}`)} className="btn-secondary"><Printer size={16} strokeWidth={1.5} /> Print</button>
            {draft && <button type="button" disabled={busy} onClick={send} className="btn-primary">Send for approval</button>}
            {['waiting', 'approved'].includes(s.status) && decides && <button type="button" disabled={busy} onClick={() => answer('rejected')} className="btn-secondary">Send back</button>}
            {s.status === 'waiting' && decides && <button type="button" disabled={busy} onClick={() => answer('approved')} className="btn-primary">Approve</button>}
            {s.status === 'approved' && <button type="button" onClick={() => setPaying(true)} className="btn-primary">Mark as paid</button>}
          </>
        }
      />
      <div className="space-y-6">
        {s.status === 'draft' && s.comment && <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">Sent back{s.decidedBy?.name ? ` by ${s.decidedBy.name}` : ''}: {s.comment}</p>}
        {!!s.hints.length && (
          <Card title="Check before you send it">
            <ul className="list-disc space-y-1.5 pl-5 text-ink-2">{s.hints.map((h) => <li key={h}>{h}</li>)}</ul>
          </Card>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {Part({ side: 'add', title: 'Paid to them', total: paid })}
          {Part({ side: 'take', title: 'Taken off', total: taken })}
        </div>
        <div className="card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div><p className="text-[13px] text-ink-3">{s.net < 0 ? 'They owe the company' : 'To pay in total'}</p><p className={`text-2xl font-medium ${s.net < 0 ? 'text-bad' : ''}`}>{pkr(Math.abs(s.net))}</p></div>
          {draft && <button type="button" onClick={() => setLine({})} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Add line</button>}
        </div>
        <p className="text-[13px] text-ink-3">{[s.preparedBy?.name && `Prepared by ${s.preparedBy.name}`, s.decidedBy?.name && ['approved', 'paid'].includes(s.status) && `approved by ${s.decidedBy.name} on ${shortDate(s.decidedAt)}`, s.paidOn && `paid on ${shortDate(s.paidOn)}`].filter(Boolean).join(', ')}</p>
      </div>
    </>
  );
}

export default function SettlementsPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(settlementsAPI.list);
  if (failed) return <LoadError what="final settlements" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { settlements, missing } = data;
  const settlement = settlements.find((s) => s._id === params.get('open'));
  if (settlement) return <SettlementView key={settlement._id} settlement={settlement} busy={busy} run={run} onGone={() => router.push(base)} />;
  const start = (journey) => run(async () => {
    const res = await settlementsAPI.create(journey);
    router.push(`${base}&open=${res.data.data._id}`);
  }, 'Worked out. Check every line');
  return (
    <>
      <PageHeader title="Final settlements" description="Last salary, unused leave, gratuity, notice, loans and tax for people who leave" />
      <div className="space-y-6">
        {!!missing.length && (
          <Card title="Still to work out" description="These people are leaving or have left" flush>
            <ul className="divide-y divide-line border-t border-line">
              {missing.map((j) => (
                <li key={j._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <Person name={j.employee.employeeName} detail={`${nameIn(EXIT_REASONS, j.exit?.reason)}, last working day ${shortDate(j.date)}`} />
                  <button type="button" disabled={busy} onClick={() => start(j._id)} className="btn-primary btn-sm">Work it out</button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card flush>
          <DataTable
            label="Final settlements"
            rows={settlements}
            columns={[
              { label: 'Person', cell: (s) => <Link href={`${base}&open=${s._id}`} className="stretch"><Person name={s.employeeName} detail={s.designation} /></Link> },
              { label: 'Last working day', cell: (s) => shortDate(s.lastDay) },
              { label: 'Status', cell: (s) => <SettlementBadge status={s.status} /> },
              { label: 'To pay', right: true, cell: (s) => <span className="whitespace-nowrap font-medium text-ink">{pkr(s.net)}</span> },
            ]}
            empty={<Empty title="No final settlements yet">When HR starts offboarding someone, they appear here and the ERP works out what they are owed.</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
