'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { invoicesAPI } from '../../lib/api';
import { useAddParam } from '../../hooks/useTab';
import { useRecords } from '../../hooks/useRecords';
import { addDays, invoiceSums } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { localToday, shortDate } from '../../lib/people';
import { CURRENCIES } from '../../lib/projects';
import RecordForm, { Field } from '../RecordForm';
import { Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput, Stat, StatusBadge, Stats, Tabs } from '../ui';
import InvoiceView, { PaymentForm } from './InvoiceView';
import Repeating, { repeatField } from './Repeating';

const VIEWS = { open: ['Unpaid', ['sent', 'part_paid', 'overdue']], drafts: ['Drafts', ['draft']], paid: ['Paid', ['paid']], void: ['Void', ['void']] };
const blankLine = { text: '', quantity: 1, price: '' };

function Lines({ form, set }) {
  const change = (index, patch) => set({ lines: form.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)) });
  return (
    <div className="space-y-3">
      {form.lines.map((l, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-lg border border-line p-3">
          <Field label="Description" className="col-span-3"><input className="input" required maxLength={300} value={l.text} onChange={(e) => change(i, { text: e.target.value })} placeholder="Milestone 2: checkout and payments" /></Field>
          <Field label="Quantity or hours"><input className="input" type="number" min="0" step="any" inputMode="decimal" required value={l.quantity} onChange={(e) => change(i, { quantity: e.target.value })} /></Field>
          <Field label={`Price (${form.currency})`}><input className="input" type="number" min="0" step="any" inputMode="decimal" required value={l.price} onChange={(e) => change(i, { price: e.target.value })} /></Field>
          <IconButton icon={Trash2} label={`Remove line ${i + 1}`} disabled={form.lines.length === 1} onClick={() => set({ lines: form.lines.filter((_, n) => n !== i) })} className="mb-0.5" />
        </div>
      ))}
      <button type="button" onClick={() => set({ lines: [...form.lines, blankLine] })} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add line</button>
    </div>
  );
}

function InvoiceForm({ invoice, projects, days, onClose, onSave }) {
  const today = localToday();
  const initial = invoice._id
    ? { ...invoice, project: invoice.project?._id || '', repeats: '' }
    : { project: '', clientName: '', clientEmail: '', clientAddress: '', currency: 'USD', issueDate: today, dueDate: addDays(today, days), lines: [blankLine], discount: '', taxPercent: '', note: '', repeats: '' };
  const derive = (patch, form) => {
    if (patch.issueDate && form.dueDate >= form.issueDate) return { dueDate: addDays(patch.issueDate, Math.round((Date.parse(form.dueDate) - Date.parse(form.issueDate)) / 86400000)) };
    const p = patch.project && projects.find((x) => x._id === patch.project);
    if (!p) return {};
    const untouched = form.lines.length === 1 && !form.lines[0].text;
    return {
      clientName: p.clientName || '', clientEmail: p.clientEmail || '', currency: p.currency || 'USD',
      ...(untouched && { lines: [{ text: p.name, quantity: 1, price: (p.type === 'hourly' ? p.hourlyRate : p.fixedAmount) || '' }] }),
    };
  };
  return (
    <RecordForm
      title={invoice._id ? 'Edit draft invoice' : 'New invoice'}
      description="It gets its number when you mark it as sent"
      submitLabel="Save draft"
      initial={initial}
      derive={derive}
      onClose={onClose}
      onSave={onSave}
      summary={(form) => <div className="flex items-baseline justify-between"><span className="text-ink-2">Total</span><span className="text-lg font-medium">{formatMoney(invoiceSums(form).total, form.currency)}</span></div>}
      sections={[
        { fields: [
          { name: 'project', label: 'Project', required: true, wide: true, hint: 'Fills in the client and the price', options: [['', 'Choose a project'], ...projects.map((p) => [p._id, p.clientName ? `${p.name}, ${p.clientName}` : p.name])] },
          { name: 'issueDate', label: 'Date', type: 'date', required: true },
          { name: 'dueDate', label: 'Due', type: 'date', required: true },
          !invoice.repeat && repeatField('invoice'),
        ].filter(Boolean) },
        { title: 'Client', fields: [
          { name: 'clientName', label: 'Name', required: true, maxLength: 120 },
          { name: 'clientEmail', label: 'Email', type: 'email', optional: true, maxLength: 120 },
          { name: 'clientAddress', label: 'Address', type: 'textarea', wide: true, optional: true, maxLength: 400 },
        ] },
        { title: 'What it is for', fields: [
          { name: 'currency', label: 'Currency', options: CURRENCIES, wide: true },
          { name: 'lines', wide: true, render: (form, set) => <Lines form={form} set={set} /> },
          { name: 'discount', label: 'Discount', type: 'number', optional: true },
          { name: 'taxPercent', label: 'Sales tax, %', type: 'number', max: 100, optional: true },
          { name: 'note', label: 'Note on the invoice', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        ] },
      ]}
    />
  );
}

export default function InvoicesPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(invoicesAPI.list);
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(null);
  const [query, setQuery] = useState('');
  useAddParam(() => setEditing({}));
  if (failed) return <LoadError what="invoices" onRetry={load} />;
  if (!data) return <PageLoading />;
  const base = '/accounts?tab=invoices';
  const { invoices, projects, company } = data;

  const save = async (form) => {
    const body = { ...form, discount: Number(form.discount || 0), taxPercent: Number(form.taxPercent || 0), lines: form.lines.map((l) => ({ ...l, quantity: Number(l.quantity), price: Number(l.price) })) };
    const id = editing._id || (await invoicesAPI.create(body)).data.data._id;
    if (editing._id) await invoicesAPI.update(id, body);
    toast.success('Draft saved');
    await load();
    router.push(`${base}&open=${id}`);
  };
  const form = editing && <InvoiceForm invoice={editing} projects={projects} days={data.invoiceDays} onClose={() => setEditing(null)} onSave={save} />;
  const invoice = invoices.find((i) => i._id === params.get('open'));
  if (invoice) return <>{form}<InvoiceView key={invoice._id} invoice={invoice} company={company} busy={busy} run={run} onEdit={() => setEditing(invoice)} onOpen={(id) => router.push(id ? `${base}&open=${id}` : base)} /></>;

  const count = (view) => invoices.filter((i) => VIEWS[view][1].includes(i.state)).length;
  const views = Object.keys(VIEWS).filter((id) => id !== 'void' || count('void')).map((id) => [id, VIEWS[id][0], count(id)]).concat([['repeating', 'Repeating']]);
  const view = views.some(([id]) => id === params.get('view')) ? params.get('view') : 'open';
  const rows = invoices.filter((i) => VIEWS[view]?.[1].includes(i.state) && `${i.number || ''} ${i.clientName} ${i.project?.name || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const open = invoices.filter((i) => VIEWS.open[1].includes(i.state));
  const totals = (list, key) => ['USD', 'PKR'].map((c) => [c, list.filter((i) => i.currency === c).reduce((s, i) => s + i[key], 0)]).filter(([, n]) => n);
  const show = (list) => (list.length ? list.map(([c, n]) => <span key={c} className="block">{formatMoney(n, c)}</span>) : formatMoney(0, 'USD'));
  const late = open.filter((i) => i.state === 'overdue');
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New invoice</button>;
  return (
    <>
      {form}
      {paying && <PaymentForm invoice={paying} onClose={() => setPaying(null)} onSave={async (values) => { await invoicesAPI.pay(paying._id, values); toast.success('Payment saved'); run(async () => {}); }} />}
      <PageHeader title="Invoices" description="What clients have to pay, and what they have paid" actions={add} />
      <div className="space-y-6">
        <Stats columns={3}>
          <Stat label="Still to come in" value={show(totals(open, 'left'))} />
          <Stat label="Overdue" value={show(totals(late, 'left'))} tone={late.length ? 'bad' : undefined} />
          <Stat label="Drafts, not sent yet" value={count('drafts')} className="col-span-2 lg:col-span-1" />
        </Stats>
        {!company?.payTo && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Your invoices do not say where to pay yet. Add your company details and bank account under Accounts settings.</p>}
        <Tabs value={view} onChange={(id) => router.push(`${base}&view=${id}`, { scroll: false })} items={views} label="Invoices" />
        {view === 'repeating' ? <Card flush><Repeating kind="invoice" /></Card> : <Card flush>
          <div className="border-b border-line p-4"><SearchInput value={query} onChange={setQuery} placeholder="Search number, client or project" /></div>
          <DataTable
            label="Invoices"
            rows={rows}
            onOpen={(i) => router.push(`${base}&open=${i._id}`)}
            columns={[
              { label: 'Invoice', cell: (i) => <span className="block min-w-0"><span className="block font-medium">{i.number || 'Draft'}</span><span className="block break-words text-[13px] text-ink-3">{i.clientName}</span></span> },
              { label: 'Project', wide: true, cell: (i) => i.project?.name || '—' },
              { label: 'Date', wide: true, cell: (i) => <span className="whitespace-nowrap">{shortDate(i.issueDate)}</span> },
              { label: view === 'paid' ? 'Paid on' : 'Due', cell: (i) => <span className="whitespace-nowrap">{shortDate(view === 'paid' ? i.paidOn : i.dueDate)}</span> },
              { label: 'Status', cell: (i) => <StatusBadge status={i.state} /> },
              { label: 'Total', right: true, cell: (i) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(i.total, i.currency)}</span> },
              ...(view === 'open' ? [{ label: 'Left to pay', right: true, cell: (i) => <span className="whitespace-nowrap">{formatMoney(i.left, i.currency)}</span> }] : []),
            ]}
            actions={view === 'open' ? (i) => <button type="button" disabled={busy} onClick={() => setPaying(i)} className="btn-secondary btn-sm">Record payment</button> : view === 'drafts' ? (i) => <button type="button" onClick={() => setEditing(i)} className="btn-secondary btn-sm">Edit</button> : undefined}
            empty={<Empty title={query ? 'Nothing matches' : { open: 'No unpaid invoices', drafts: 'No drafts', paid: 'No paid invoices yet', void: 'No void invoices' }[view]} action={!query && view === 'open' && add}>{query ? null : 'Make an invoice from a project, send it as a PDF, and record the payment here.'}</Empty>}
          />
        </Card>}
      </div>
    </>
  );
}
