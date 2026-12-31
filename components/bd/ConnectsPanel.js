'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import { FileText, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { connectsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { namesFor } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { readFile } from '../../lib/mail';
import { errorText } from '../../lib/people';
import { accountFields, useAccounts } from '../accounts/money';
import { useConfirm } from '../Confirm';
import RecordForm, { Field } from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../ui';

const LARGEST = 4 * 1024 * 1024;
const STATES = { sent: ['With Accounts', 'info'], question: ['Accounts asks', 'warn'], logged: ['Logged', 'good'], '': ['Not sent', 'plain'] };

function BuyForm({ record, data, onClose, onSave }) {
  const has = record.invoice || record.invoiceLink;
  return (
    <RecordForm
      title={record.status === 'question' ? 'Answer Accounts' : record._id ? 'Edit purchase' : 'Connects bought'}
      description={record.status === 'question' ? record.question : 'Accounts gets it with the invoice, and logs it as an expense'}
      submitLabel={record._id && record.status === 'sent' ? 'Save changes' : 'Send to Accounts'}
      initial={{ day: record.day || data.today, profile: record.profile || (data.profiles.length === 1 ? data.profiles[0] : ''), connects: record.connects ?? '', amount: record.amount ?? '', card: record.card || (data.cards.length === 1 ? data.cards[0] : ''), invoiceNumber: record.invoiceNumber || '', invoiceLink: record.invoiceLink || '', note: record.note || '', file: null }}
      onClose={onClose}
      onSave={async ({ file, ...form }) => {
        if (!file && !record.invoice && !form.invoiceLink) { toast.error('Add the invoice, as a file or as a link'); return false; }
        if (file && file.size > LARGEST) { toast.error('The invoice can be at most 4 MB'); return false; }
        return onSave({ ...form, ...(file && { file: await readFile(file) }) });
      }}
      sections={[{ fields: [
        data.profiles.length ? { name: 'profile', label: 'Bought for the profile', required: true, options: namesFor(data.profiles, record.profile) } : { name: 'profile', label: 'Bought for the profile', required: true, maxLength: 60 },
        { name: 'day', label: 'Bought on', type: 'date', required: true, max: data.today },
        { name: 'connects', label: 'How many connects', type: 'number', step: 1, min: 1, required: true },
        { name: 'amount', label: 'Paid in USD', type: 'number', required: true, hint: 'The total on the invoice, with tax' },
        { name: 'card', wide: true, render: (form, set) => (
          <Field label="Paid with the card" hint="A name and the last 4 digits. Never the whole number">
            <input className="input" list="connects-cards" required maxLength={60} autoComplete="off" placeholder="Meezan Visa 4321" value={form.card} onChange={(e) => set({ card: e.target.value })} />
            <datalist id="connects-cards">{data.cards.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
        ) },
        { name: 'file', wide: true, render: (form, set) => (
          <Field label={record.invoice ? 'Replace the invoice' : 'Invoice'} optional={!!has} hint="PDF or picture, up to 4 MB">
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="input h-auto py-2" onChange={(e) => set({ file: e.target.files[0] || null })} />
          </Field>
        ) },
        { name: 'invoiceLink', label: 'Or a link to the invoice', type: 'url', optional: true, placeholder: 'https://', maxLength: 500 },
        { name: 'invoiceNumber', label: 'Invoice number', optional: true, maxLength: 60, hint: 'Stops the same invoice from being sent twice' },
        { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
      ] }]}
    />
  );
}

function LogForm({ record, data, onClose, onSave }) {
  const accounts = useAccounts();
  // The same card is nearly always paid from the same account.
  const last = data.accounts?.[record.card] || '';
  return (
    <RecordForm
      title={`Log the connects for ${record.profile}`}
      description={[record.connects && `${record.connects} connects`, formatMoney(record.amount), record.card].filter(Boolean).join(', ')}
      submitLabel="Log as an expense"
      initial={{ day: record.day, account: last, accountAmount: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'day', label: 'Paid on', type: 'date', required: true, max: data.today, wide: true },
        ...accountFields(accounts, form, 'USD', 'The account behind this card'),
      ] }]}
    />
  );
}

// BD buys connects and sends the invoice. Accounts logs the purchase with one press, or asks. The same list for both.
export default function ConnectsPanel() {
  const inAccounts = usePathname() === '/accounts';
  const { data, failed, busy, load, run } = useRecords(connectsAPI.list);
  const confirm = useConfirm();
  const [show, setShow] = useState(null);
  const [buying, setBuying] = useState(null);
  const [logging, setLogging] = useState(null);
  const [asking, setAsking] = useState(null);
  useAddParam(() => setBuying({}), !inAccounts);
  if (failed) return <LoadError what="the connects purchases" onRetry={load} />;
  if (!data) return <PageLoading />;
  const logs = inAccounts && data.can.log;
  const count = (state) => data.records.filter((r) => r.status === state).length;
  const tab = show ?? (!logs && count('question') ? 'question' : count('sent') || logs || !count('logged') ? 'sent' : 'logged');
  const rows = data.records.filter((r) => r.status === tab);
  const open = async (r) => {
    try {
      const url = URL.createObjectURL((await connectsAPI.invoice(r._id)).data);
      const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      toast.error(errorText(err, 'Could not open the invoice.'));
    }
  };
  const remove = async (r) => {
    if (await confirm({ title: 'Delete this purchase?', body: `${r.profile}, ${formatMoney(r.amount)}. Its invoice is deleted too.` })) run(() => connectsAPI.delete(r._id), 'Deleted');
  };
  const undo = async (r) => {
    if (await confirm({ title: 'Take it out of the expenses?', body: `The expense of ${formatMoney(r.amount)} is deleted, and the purchase waits to be logged again.`, action: 'Take it out' })) run(() => connectsAPI.undo(r._id), 'Taken out of the expenses');
  };
  const add = <button type="button" onClick={() => setBuying({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Connects bought</button>;
  const empty = { sent: logs ? 'Nothing to log' : 'Nothing waits for Accounts', question: 'No open questions', logged: 'Nothing logged yet', '': 'Nothing here' };
  return (
    <>
      {buying && <BuyForm record={buying} data={data} onClose={() => setBuying(null)} onSave={(f) => run(() => (buying._id ? connectsAPI.update(buying._id, f) : connectsAPI.create(f)), buying.status === 'sent' ? 'Saved' : 'Sent to Accounts')} />}
      {logging && <LogForm record={logging} data={data} onClose={() => setLogging(null)} onSave={(f) => run(() => connectsAPI.log(logging._id, f), 'Logged as an expense')} />}
      {asking && (
        <RecordForm
          title={`Ask ${asking.by?.name || 'BD'}`}
          submitLabel="Send the question"
          initial={{ question: '' }}
          onClose={() => setAsking(null)}
          onSave={(f) => run(() => connectsAPI.ask(asking._id, f.question), 'Sent to BD')}
          sections={[{ fields: [{ name: 'question', label: 'What is missing or wrong', type: 'textarea', required: true, wide: true, maxLength: 500, placeholder: 'The invoice shows another amount' }] }]}
        />
      )}
      <PageHeader title={logs ? 'Connects to log' : 'Connects'} description={logs ? 'BD bought these on Upwork. Check the invoice, then log it from the right card' : 'Send each purchase to Accounts with its invoice, so it is logged for the right profile and card'} actions={!logs && data.can.add ? add : undefined} />
      <Tabs label="Which purchases" className="mb-6" value={tab} onChange={setShow} items={[['sent', logs ? 'To log' : 'With Accounts'], ['question', logs ? 'Asked BD' : 'Accounts asks'], ['logged', 'Logged'], count('') > 0 && !logs && ['', 'Before Accounts got them']].filter(Boolean).map(([id, label]) => [id, label, count(id)])} />
      <Card flush>
        <DataTable
          label="Connects bought"
          rows={rows}
          columns={[
            { label: 'Profile', cell: (r) => <span className="block md:max-w-xs"><span className="font-medium">{r.profile}</span><span className="block text-[13px] text-ink-3">{[r.connects && `${r.connects} connects`, `bought ${dayText(r.day)}`, r.by?.name && `by ${r.by.name}`].filter(Boolean).join(', ')}</span>{r.note && <span className="block text-[13px] text-ink-3">{r.note}</span>}{r.question && <span className="block text-[13px] text-warn">Accounts asks: {r.question}</span>}</span> },
            { label: 'Card', cell: (r) => <span>{r.card || '—'}{r.paidFrom && <span className="block text-[13px] text-ink-3">from {r.paidFrom}</span>}</span> },
            { label: 'Invoice', cell: (r) => <span className="block">{r.invoice ? <button type="button" onClick={() => open(r)} className="link inline-flex items-center gap-1.5"><FileText size={14} strokeWidth={1.5} /> Open</button> : r.invoiceLink ? <a href={r.invoiceLink} target="_blank" rel="noopener noreferrer" className="link">Open link</a> : '—'}{r.invoiceNumber && <span className="block text-[13px] text-ink-3">{r.invoiceNumber}</span>}</span> },
            { label: 'Status', cell: (r) => <span><Badge tone={STATES[r.status][1]} dot>{r.status === 'sent' && logs ? 'To log' : STATES[r.status][0]}</Badge>{r.loggedOn && <span className="block text-[13px] text-ink-3">{dayText(r.loggedOn)}, {r.loggedBy?.name}</span>}{r.twice && r.status !== 'logged' && <span className="block text-[13px] text-warn">Same profile, day and amount as another one</span>}</span> },
            { label: 'Amount', right: true, cell: (r) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(r.amount)}</span> },
          ]}
          actions={(r) => (
            <>
              {logs && r.status === 'sent' && <button type="button" onClick={() => setAsking(r)} className="btn-quiet btn-sm">Ask BD</button>}
              {logs && r.status === 'sent' && <button type="button" onClick={() => setLogging(r)} className="btn-primary btn-sm">Log it</button>}
              {logs && r.status === 'logged' && <IconButton icon={Undo2} label="Take it out of the expenses" disabled={busy} onClick={() => undo(r)} />}
              {!logs && r.edit && (['question', ''].includes(r.status) ? <button type="button" onClick={() => setBuying(r)} className="btn-secondary btn-sm">{r.status ? 'Answer' : 'Send to Accounts'}</button> : <IconButton icon={Pencil} label="Edit" onClick={() => setBuying(r)} />)}
              {!logs && r.edit && <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => remove(r)} />}
            </>
          )}
          empty={<Empty title={empty[tab]} action={!logs && data.can.add && tab === 'sent' ? add : undefined} />}
        />
      </Card>
    </>
  );
}
