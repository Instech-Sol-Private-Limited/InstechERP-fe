'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { taxesAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { EVERY } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { nameIn } from '../../lib/hr';
import { formatDay, formatMonth, localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../ui';
import { accountFields, useAccounts } from './money';

const pkr = (n) => formatMoney(n, 'PKR');
const KINDS = { salary: 'Income tax from salaries', vendor: 'Tax held back from suppliers', eobi: 'EOBI' };

function DepositForm({ row, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title="Record a deposit"
      description={`${row.label}, ${formatMonth(row.month)}. ${pkr(row.left)} is left`}
      submitLabel="Save deposit"
      initial={{ amount: row.left, paidOn: localToday(), reference: '', account: '', accountAmount: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true },
        { name: 'paidOn', label: 'Deposited on', type: 'date', required: true, max: localToday() },
        { name: 'reference', label: 'CPR or challan number', wide: true, optional: true, maxLength: 80 },
        ...accountFields(accounts, form, 'PKR'),
      ] }]}
    />
  );
}

function DateForm({ date, onClose, onSave }) {
  return (
    <RecordForm
      title={date._id ? 'Edit date' : 'Add a date'}
      submitLabel="Save"
      initial={{ title: '', every: 'month', due: localToday(), note: '', ...date }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 160 },
        { name: 'due', label: 'Next date', type: 'date', required: true },
        { name: 'every', label: 'How often', options: EVERY },
        { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
      ] }]}
    />
  );
}

export default function TaxesPanel() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(taxesAPI.list);
  const [view, setView] = useState('months');
  const [depositing, setDepositing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [finishing, setFinishing] = useState(null);
  if (failed) return <LoadError what="taxes" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { months, deposits, dates, templates } = data;
  const today = localToday();
  const open = dates.filter((d) => !d.finished);
  const done = dates.flatMap((d) => d.done.map((x) => ({ ...x, title: d.title, key: `${d._id} ${x.due}` }))).sort((a, b) => b.on.localeCompare(a.on));
  const saved = (message) => { toast.success(message); run(async () => {}); };
  const removeDeposit = async (d) => {
    if (await confirm({ title: 'Delete this deposit?', body: `${KINDS[d.kind]}, ${formatMonth(d.month)}, ${pkr(d.amount)}. The tax counts as not deposited again.` })) run(() => taxesAPI.deleteDeposit(d._id), 'Deposit deleted');
  };
  const removeDate = async (d) => {
    if (await confirm({ title: 'Remove from the calendar?', body: d.title, action: 'Remove' })) run(() => taxesAPI.deleteDate(d._id), 'Removed');
  };
  const views = [['months', 'Held back and deposited', months.filter((m) => m.left >= 1).length], ['dates', 'Dates', open.length], ['history', 'History']];
  return (
    <>
      {depositing && <DepositForm row={depositing} onClose={() => setDepositing(null)} onSave={async (form) => { await taxesAPI.deposit({ ...form, kind: depositing.kind, month: depositing.month }); saved('Deposit saved'); }} />}
      {editing && <DateForm date={editing} onClose={() => setEditing(null)} onSave={async (form) => { await (editing._id ? taxesAPI.updateDate(editing._id, form) : taxesAPI.addDate({ title: form.title, every: form.every, due: form.due, note: form.note })); saved('Saved'); }} />}
      {finishing && (
        <RecordForm
          title="Mark as done"
          description={`${finishing.title}, due ${formatDay(finishing.due)}`}
          submitLabel="Mark as done"
          initial={{ on: today, reference: '' }}
          onClose={() => setFinishing(null)}
          onSave={async (form) => { await taxesAPI.doneDate(finishing._id, { ...form, due: finishing.due }); saved('Done'); }}
          sections={[{ fields: [{ name: 'on', label: 'Done on', type: 'date', required: true, max: today }, { name: 'reference', label: 'Reference number', optional: true, maxLength: 80 }] }]}
        />
      )}
      <PageHeader title="Taxes" description="What you held back, what you deposited, and the dates to keep. Check rates and dates with your tax adviser" actions={view === 'dates' && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add a date</button>} />
      <Tabs className="mb-6" value={view} onChange={setView} items={views} label="Taxes" />
      {view === 'months' && (
        <Card flush>
          <DataTable
            label="Held back and deposited"
            rowKey={(m) => `${m.month} ${m.kind}`}
            rows={months}
            columns={[
              { label: 'What', cell: (m) => <span><span className="block font-medium">{m.label}</span><span className="block text-[13px] text-ink-3">{formatMonth(m.month)}</span></span> },
              { label: 'Held back', right: true, cell: (m) => <span className="whitespace-nowrap">{pkr(m.held)}</span> },
              { label: 'Deposited', right: true, cell: (m) => <span className="whitespace-nowrap">{pkr(m.deposited)}</span> },
              { label: 'Left', right: true, cell: (m) => <span className="whitespace-nowrap font-medium text-ink">{pkr(m.left)}</span> },
              { label: 'Status', cell: (m) => (m.left < 1 ? <Badge tone="good" dot>Deposited</Badge> : <Badge tone={m.late ? 'bad' : 'warn'} dot>{m.late ? 'Overdue since' : 'By'} {shortDate(m.by)}</Badge>) },
            ]}
            actions={(m) => m.left >= 1 && <button type="button" onClick={() => setDepositing(m)} className="btn-secondary btn-sm">Record deposit</button>}
            empty={<Empty title="Nothing held back in the last year">Tax and EOBI from paid salaries and bills are added up here for each month.</Empty>}
          />
        </Card>
      )}
      {view === 'dates' && (
        <div className="space-y-6">
          <Card flush>
            <DataTable
              label="Dates"
              rows={open}
              columns={[
                { label: 'What', cell: (d) => <span><span className="block font-medium">{d.title}</span>{d.note && <span className="block text-[13px] text-ink-3">{d.note}</span>}</span> },
                { label: 'How often', cell: (d) => nameIn(EVERY, d.every) },
                { label: 'Next date', cell: (d) => <Badge tone={d.due < today ? 'bad' : d.due === today ? 'warn' : 'plain'} dot={d.due <= today}>{d.due < today ? 'Overdue, ' : ''}{formatDay(d.due)}</Badge> },
              ]}
              actions={(d) => <><button type="button" disabled={busy} onClick={() => setFinishing(d)} className="btn-secondary btn-sm">Done</button><IconButton icon={Pencil} label={`Edit ${d.title}`} onClick={() => setEditing(d)} /><IconButton icon={Trash2} label={`Remove ${d.title}`} disabled={busy} onClick={() => removeDate(d)} /></>}
              empty={<Empty title="No dates yet">Add the ones below that apply to your company.</Empty>}
            />
          </Card>
          {!!templates.length && (
            <Card title="Common dates in Pakistan" description="Add only what applies to you. You can change every date" flush>
              <ul className="divide-y divide-line border-t border-line">
                {templates.map((t) => (
                  <li key={t.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0"><p className="break-words font-medium">{t.title}</p><p className="text-[13px] text-ink-3">{nameIn(EVERY, t.every)}, next {t.due.map((d) => shortDate(d)).join(', ')}{t.note ? `. ${t.note}` : ''}</p></div>
                    <button type="button" disabled={busy} onClick={() => run(() => taxesAPI.addDate({ template: t.key }), 'Added')} className="btn-secondary btn-sm">Add</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
      {view === 'history' && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Card title="Deposits" flush>
            <DataTable
              label="Deposits"
              rows={deposits}
              columns={[
                { label: 'What', cell: (d) => <span><span className="block font-medium">{KINDS[d.kind]}</span><span className="block text-[13px] text-ink-3">{[formatMonth(d.month), d.reference, d.account?.name].filter(Boolean).join(', ')}</span></span> },
                { label: 'Deposited on', cell: (d) => <span className="whitespace-nowrap">{shortDate(d.paidOn)}</span> },
                { label: 'Amount', right: true, cell: (d) => <span className="whitespace-nowrap font-medium text-ink">{pkr(d.amount)}</span> },
              ]}
              actions={(d) => <IconButton icon={Trash2} label="Delete deposit" disabled={busy} onClick={() => removeDeposit(d)} />}
              empty={<Empty title="No deposits yet" />}
            />
          </Card>
          <Card title="Dates that were done" flush>
            <DataTable
              label="Dates that were done"
              rowKey={(d) => d.key}
              rows={done}
              columns={[
                { label: 'What', cell: (d) => <span><span className="block font-medium">{d.title}</span><span className="block text-[13px] text-ink-3">{[d.by?.name, d.reference].filter(Boolean).join(', ')}</span></span> },
                { label: 'Due', cell: (d) => <span className="whitespace-nowrap">{shortDate(d.due)}</span> },
                { label: 'Done', cell: (d) => <Badge tone={d.on > d.due ? 'bad' : 'good'} dot>{shortDate(d.on)}</Badge> },
              ]}
              empty={<Empty title="Nothing done yet" />}
            />
          </Card>
        </div>
      )}
    </>
  );
}
