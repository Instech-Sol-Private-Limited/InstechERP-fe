'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { billsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { BILL_CATEGORIES, addDays } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { hasFullAccess } from '../../lib/roles';
import { localToday, plural, sentence, shortDate, toDateInput } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../ui';
import RecordView from './RecordView';
import Repeating, { repeatField } from './Repeating';
import SecondLooks from './SecondLooks';
import { accountFields, useAccounts, useDoubleCheck } from './money';

const base = '/accounts?tab=bills';
const blankVendor = { name: '', email: '', phone: '', taxNumber: '', filer: false, taxKind: 'none', payTo: '', payDays: 14, note: '', archived: false };

function VendorForm({ vendor, withholding, onClose, onSave }) {
  return (
    <RecordForm
      title={vendor._id ? `Edit ${vendor.name}` : 'Add supplier'}
      submitLabel={vendor._id ? 'Save changes' : 'Add supplier'}
      initial={{ ...blankVendor, ...vendor }}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'name', label: 'Name', required: true, wide: true, maxLength: 120 },
          { name: 'email', label: 'Email', type: 'email', optional: true, maxLength: 120 },
          { name: 'phone', label: 'Phone', optional: true, maxLength: 40 },
          { name: 'payTo', label: 'Where to pay', type: 'textarea', wide: true, optional: true, maxLength: 500, placeholder: 'Bank, account title, IBAN' },
          { name: 'payDays', label: 'Days to pay a bill', type: 'number', step: 1, max: 365, required: true },
        ] },
        { title: 'Tax', fields: [
          { name: 'taxNumber', label: 'NTN or CNIC', optional: true, maxLength: 40 },
          { name: 'taxKind', label: 'What you buy from them', options: withholding.map((w) => [w.key, w.label]), hint: 'Decides how much tax is held back, if you switched that on' },
          { name: 'filer', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.filer} onChange={(e) => set({ filer: e.target.checked })} /> They are on the FBR Active Taxpayers List</label> },
        ] },
        { title: 'Other', fields: [
          { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500 },
          vendor._id && { name: 'archived', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.archived} onChange={(e) => set({ archived: e.target.checked })} /> Hide them from new bills</label> },
        ].filter(Boolean) },
      ]}
    />
  );
}

function BillForm({ bill, vendors, onClose, onSave }) {
  const today = localToday();
  const daysOf = (id) => vendors.find((v) => v._id === id)?.payDays ?? 14;
  return (
    <RecordForm
      title={bill._id ? 'Edit bill' : 'Add bill'}
      submitLabel={bill._id ? 'Save changes' : 'Add bill'}
      initial={{ title: '', supplier: '', billNumber: '', category: 'software', amount: '', currency: 'PKR', date: today, dueDate: addDays(today, 14), link: '', note: '', repeats: '', ...bill }}
      derive={(patch, form) => (patch.supplier || (patch.date && !bill._id) ? { dueDate: addDays(patch.date || form.date, daysOf(patch.supplier ?? form.supplier)) } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'title', label: 'What it is for', required: true, wide: true, maxLength: 120, placeholder: 'Server hosting, November' },
          { name: 'supplier', label: 'Supplier', options: [['', 'Not in the list'], ...vendors.filter((v) => !v.archived || v._id === bill.supplier).map((v) => [v._id, v.name])] },
          { name: 'billNumber', label: 'Bill number', optional: true, maxLength: 60, hint: 'Stops the same bill from being entered twice' },
          { name: 'amount', label: 'Amount', type: 'number', required: true },
          { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
          { name: 'category', label: 'Category', options: BILL_CATEGORIES },
          { name: 'date', label: 'Date of the bill', type: 'date', required: true },
          { name: 'dueDate', label: 'Pay by', type: 'date', required: true },
          !bill.repeat && repeatField('bill'),
          { name: 'link', label: 'Link to the bill', type: 'url', optional: true, wide: true, placeholder: 'https://', maxLength: 500 },
          { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
        ].filter(Boolean) },
      ]}
    />
  );
}

// `start`: what is known already, for example from a bank statement.
export function PayForm({ bill, withholdTax, withholding, start, onClose, onSave }) {
  const accounts = useAccounts();
  const rates = withholding.find((w) => w.key === bill.supplier?.taxKind);
  const rate = withholdTax && rates ? (bill.supplier.filer ? rates.filer : rates.nonFiler) : 0;
  return (
    <RecordForm
      title={`Pay: ${bill.title}`}
      description={[bill.vendor, formatMoney(bill.amount, bill.currency)].filter(Boolean).join(', ')}
      submitLabel="Mark as paid"
      initial={{ paidOn: localToday(), taxWithheld: rate ? Math.round((bill.amount * rate) / 100) : '', paymentMethod: 'Bank Transfer', account: '', accountAmount: '', ...start }}
      onClose={onClose}
      onSave={onSave}
      summary={(form) => <div className="flex items-baseline justify-between"><span className="text-ink-2">To send to the supplier</span><span className="text-lg font-medium">{formatMoney(bill.amount - Number(form.taxWithheld || 0), bill.currency)}</span></div>}
      sections={(form) => [
        { fields: [
          bill.supplier?.payTo && { name: 'payTo', wide: true, render: () => <div className="rounded-lg bg-canvas px-4 py-3"><p className="text-[13px] text-ink-3">Where to pay</p><p className="whitespace-pre-line break-words">{bill.supplier.payTo}</p></div> },
          { name: 'paidOn', label: 'Paid on', type: 'date', required: true, max: localToday() },
          { name: 'paymentMethod', label: 'Payment method', maxLength: 80 },
          { name: 'taxWithheld', label: `Tax held back (${bill.currency})`, type: 'number', optional: true, wide: true, hint: rate ? `${rate}% for ${rates.label.toLowerCase()}, ${bill.supplier.filer ? 'on' : 'not on'} the taxpayers list. You deposit this with the FBR under Taxes` : 'You deposit this with the FBR under Taxes' },
          ...accountFields(accounts, form, bill.currency),
        ].filter(Boolean) },
      ]}
    />
  );
}

function BillStatus({ bill: b }) {
  const today = localToday();
  if (b.status === 'paid') return <Badge tone="good" dot>Paid {shortDate(b.paidOn || b.date)}</Badge>;
  if (b.approval?.status === 'waiting') return <Badge tone="warn" dot>Waiting for approval</Badge>;
  if (b.approval?.status === 'rejected') return <Badge tone="bad" dot>Not approved</Badge>;
  if (b.dueDate && b.dueDate < today) return <Badge tone="bad" dot>Overdue</Badge>;
  return <Badge tone="info" dot>Ready to pay</Badge>;
}

export default function BillsPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const checkDouble = useDoubleCheck();
  const { data, failed, busy, load, run } = useRecords(billsAPI.list);
  const [bill, setBill] = useState(null);
  const [vendor, setVendor] = useState(null);
  const [paying, setPaying] = useState(null);
  const [viewing, setViewing] = useState(null);
  useAddParam(() => setBill({}), !!data);
  if (failed) return <LoadError what="bills" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { bills, vendors, looks, withholdTax, withholding, billLimit } = data;
  const decides = hasFullAccess(user);
  const waiting = bills.filter((b) => b.approval?.status === 'waiting');
  const open = bills.filter((b) => b.status === 'pending');
  const paid = bills.filter((b) => b.status === 'paid').reverse();
  const views = [['open', 'To pay', open.length], ['paid', 'Paid', paid.length], ['looks', 'Worth a second look', looks.length], ['repeating', 'Repeating'], ['suppliers', 'Suppliers', vendors.length]];
  const view = views.some(([id]) => id === params.get('view')) ? params.get('view') : 'open';

  const saved = (message) => { toast.success(message); run(async () => {}); };
  const saveBill = async (form) => {
    const sure = bill._id ? {} : await checkDouble(form);
    if (!sure) return false;
    await (bill._id ? billsAPI.update(bill._id, form) : billsAPI.create({ ...form, ...sure }));
    saved(bill._id ? 'Bill updated' : 'Bill added');
    return true;
  };
  const saveVendor = async (form) => {
    await (vendor._id ? billsAPI.updateVendor(vendor._id, form) : billsAPI.createVendor(form));
    saved(vendor._id ? 'Supplier updated' : 'Supplier added');
  };
  const answer = async (b, decision) => {
    const comment = decision === 'rejected' ? await confirm({ title: 'Do not pay this bill?', body: b.title, action: 'Reject', input: { label: 'Why (Accounts sees this)', required: true } }) : '';
    if (comment !== null) run(() => billsAPI.answer(b._id, { decision, comment }), decision === 'approved' ? 'Bill approved' : 'Bill rejected');
  };
  const remove = async (b) => {
    if (await confirm({ title: `Delete ${b.title}?`, body: `${formatMoney(b.amount, b.currency)}${b.vendor ? ` from ${b.vendor}` : ''}. Only for a bill entered by mistake.` })) run(() => billsAPI.delete(b._id), 'Bill deleted');
  };
  const edit = (b) => setBill({ ...b, supplier: b.supplier?._id || '', date: toDateInput(b.date), dueDate: b.dueDate || localToday() });
  const linkOf = (b) => /^https?:/.test(b.link || '') && <a href={b.link} target="_blank" rel="noreferrer" aria-label={`Open the file of ${b.title}`} title="Open the bill" className="btn-icon"><ExternalLink size={16} strokeWidth={1.5} /></a>;
  const add = view === 'suppliers'
    ? <button type="button" onClick={() => setVendor({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add supplier</button>
    : view !== 'looks' && <button type="button" onClick={() => setBill({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add bill</button>;

  return (
    <>
      {bill && <BillForm bill={bill} vendors={vendors} onClose={() => setBill(null)} onSave={saveBill} />}
      {vendor && <VendorForm vendor={vendor} withholding={withholding} onClose={() => setVendor(null)} onSave={saveVendor} />}
      {viewing && (
        <RecordView
          title={viewing.title}
          onClose={() => setViewing(null)}
          rows={[
            ['Amount', formatMoney(viewing.amount, viewing.currency)],
            ['Tax held back', viewing.taxWithheld > 0 && formatMoney(viewing.taxWithheld, viewing.currency)],
            ['Paid on', shortDate(viewing.paidOn || viewing.date)],
            ['Paid through', viewing.paymentMethod],
            ['Supplier', viewing.vendor],
            ['Bill number', viewing.billNumber],
            ['Category', sentence(viewing.category)],
            ['Date of the bill', shortDate(viewing.date)],
            ['Pay by', viewing.dueDate && shortDate(viewing.dueDate)],
            ['Approved by', viewing.approval?.status === 'approved' && viewing.approval.by?.name],
            ['Note', viewing.note],
          ]}
        />
      )}
      {paying && <PayForm bill={paying} withholdTax={withholdTax} withholding={withholding} onClose={() => setPaying(null)} onSave={async (form) => { await billsAPI.pay(paying._id, form); saved('Bill paid'); }} />}
      <PageHeader title="Bills" description={billLimit > 0 ? `Bills over ${formatMoney(billLimit, 'PKR')} need the Operations Manager's approval before you pay them` : "Every bill needs the Operations Manager's approval before you pay it"} actions={add} />
      <div className="space-y-6">
        {!!waiting.length && decides && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">{plural(waiting.length, 'bill waits', 'bills wait')} for your approval.</p>}
        <Tabs value={view} onChange={(id) => router.push(`${base}&view=${id}`, { scroll: false })} items={views} label="Bills" />
        <Card flush>
          {view === 'looks' ? <SecondLooks rows={looks} busy={busy} run={run} /> : view === 'repeating' ? <Repeating kind="bill" /> : view === 'suppliers' ? (
            <DataTable
              label="Suppliers"
              rows={vendors}
              columns={[
                { label: 'Supplier', cell: (v) => <span className="min-w-0"><span className="block font-medium">{v.name}</span><span className="block break-words text-[13px] text-ink-3">{[v.email, v.phone].filter(Boolean).join(', ') || 'No contact details'}</span></span> },
                { label: 'What you buy', wide: true, cell: (v) => (v.taxKind === 'none' ? '—' : withholding.find((w) => w.key === v.taxKind)?.label || '—') },
                { label: 'Taxpayers list', cell: (v) => (v.filer ? <Badge tone="good" dot>On the list</Badge> : <Badge>Not on the list</Badge>) },
                { label: 'Pays within', cell: (v) => plural(v.payDays, 'day') },
                { label: 'Status', cell: (v) => (v.archived ? 'Hidden' : 'In use') },
              ]}
              onOpen={setVendor}
              actions={(v) => <button type="button" onClick={() => setVendor(v)} className="btn-secondary btn-sm">Edit</button>}
              empty={<Empty title="No suppliers yet">Hosting, internet, landlord, contractors. Their bank details and tax status are filled in for each bill.</Empty>}
            />
          ) : (
            <DataTable
              label={view === 'open' ? 'Bills to pay' : 'Paid bills'}
              rows={view === 'open' ? open : paid}
              onOpen={view === 'open' ? edit : setViewing}
              columns={[
                { label: 'Bill', cell: (b) => <span className="min-w-0"><span className="block break-words font-medium">{b.title}</span><span className="block break-words text-[13px] text-ink-3">{[b.vendor, b.billNumber && `no. ${b.billNumber}`].filter(Boolean).join(', ') || 'No supplier'}</span>{b.approval?.status === 'rejected' && <span className="block break-words text-[13px] text-bad">{b.approval.comment}</span>}</span> },
                { label: 'Category', wide: true, cell: (b) => sentence(b.category) },
                { label: 'Pay by', cell: (b) => <span className="whitespace-nowrap">{b.dueDate ? shortDate(b.dueDate) : 'No date'}</span> },
                { label: 'Status', cell: (b) => <BillStatus bill={b} /> },
                { label: 'Amount', right: true, cell: (b) => <span className="whitespace-nowrap"><span className="font-medium text-ink">{formatMoney(b.amount, b.currency)}</span>{b.taxWithheld > 0 && <span className="block text-[13px] text-ink-3">{formatMoney(b.taxWithheld, b.currency)} tax held back</span>}</span> },
              ]}
              actions={view === 'open' ? (b) => (
                <>
                  {b.approval?.status === 'waiting' && decides && <><button type="button" disabled={busy} onClick={() => answer(b, 'approved')} className="btn-primary btn-sm">Approve</button><IconButton icon={X} label={`Reject ${b.title}`} disabled={busy} onClick={() => answer(b, 'rejected')} /></>}
                  {!['waiting', 'rejected'].includes(b.approval?.status) && <button type="button" disabled={busy} onClick={() => setPaying(b)} className="btn-secondary btn-sm">Pay</button>}
                  {(b.approval?.status === 'rejected' || (b.approval?.status === 'waiting' && !decides)) && <button type="button" onClick={() => edit(b)} className="btn-secondary btn-sm">Edit</button>}
                  {linkOf(b)}
                  {!(b.approval?.status === 'waiting' && decides) && <IconButton icon={Trash2} label={`Delete ${b.title}`} disabled={busy} onClick={() => remove(b)} />}
                </>
              ) : linkOf}
              empty={<Empty title={view === 'open' ? 'No bills to pay' : 'No paid bills yet'}>{view === 'open' ? 'Add a bill when it arrives, and it shows up here until it is paid.' : 'Bills you paid in the last year are listed here.'}</Empty>}
            />
          )}
        </Card>
      </div>
    </>
  );
}
