'use client';

import { useAuth } from '../../contexts/AuthContext';
import { managesPaper } from '../../lib/roles';
import { useState } from 'react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { Printer } from 'lucide-react';
import { invoicesAPI } from '../../lib/api';
import { invoiceSums } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import Printable, { printAs } from '../Printable';
import { Mark } from '../Brand';
import RecordForm from '../RecordForm';
import { Card, PageHeader, StatusBadge } from '../ui';
import { accountFields, useAccounts } from './money';

function Paper({ invoice: i, company = {} }) {
  const { sum, tax } = invoiceSums(i);
  const money = (n) => formatMoney(n, i.currency);
  return (
    <article className="text-sm text-ink">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <Mark className="mb-4 h-9 w-auto" />
          <p className="text-base font-medium">{company.name || 'Your company'}</p>
          <p className="whitespace-pre-line break-words text-ink-2">{[company.address, company.email, company.phone, company.taxNumber && `Tax number: ${company.taxNumber}`].filter(Boolean).join('\n')}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl">{i.status === 'void' ? 'Void invoice' : 'Invoice'}</p>
          <p className="font-medium">{i.number || 'Draft, no number yet'}</p>
        </div>
      </header>
      <div className="mt-8 flex flex-wrap justify-between gap-6">
        <div className="min-w-0">
          <p className="text-[13px] text-ink-3">For</p>
          <p className="font-medium">{i.clientName}</p>
          <p className="whitespace-pre-line break-words text-ink-2">{[i.clientAddress, i.clientEmail].filter(Boolean).join('\n')}</p>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1">
          <dt className="text-ink-3">Date</dt><dd className="text-right">{shortDate(i.issueDate)}</dd>
          <dt className="text-ink-3">Due</dt><dd className="text-right font-medium">{shortDate(i.dueDate)}</dd>
        </dl>
      </div>
      <table className="mt-8 w-full text-left">
        <thead><tr className="border-b border-line-2 text-[13px] text-ink-3"><th scope="col" className="py-2 font-normal">Description</th><th scope="col" className="hidden py-2 pl-4 text-right font-normal sm:table-cell print:table-cell">Quantity</th><th scope="col" className="hidden py-2 pl-4 text-right font-normal sm:table-cell print:table-cell">Price</th><th scope="col" className="py-2 pl-4 text-right font-normal">Amount</th></tr></thead>
        <tbody>
          {i.lines.map((l, n) => (
            // eslint-disable-next-line react/no-array-index-key
            <tr key={n} className="break-inside-avoid border-b border-line align-top">
              <td className="break-words py-2.5">{l.text}<span className="block text-[13px] text-ink-3 sm:hidden print:hidden">{l.quantity} at {money(l.price)}</span></td>
              <td className="hidden py-2.5 pl-4 text-right sm:table-cell print:table-cell">{l.quantity}</td>
              <td className="hidden whitespace-nowrap py-2.5 pl-4 text-right sm:table-cell print:table-cell">{money(l.price)}</td>
              <td className="whitespace-nowrap py-2.5 pl-4 text-right">{money(l.quantity * l.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5 break-inside-avoid">
        {[(i.discount > 0 || tax > 0) && ['Subtotal', money(sum)], i.discount > 0 && ['Discount', `-${money(i.discount)}`], tax > 0 && [`Sales tax, ${i.taxPercent}%`, money(tax)]].filter(Boolean).map(([label, value]) => <div key={label} className="flex justify-between gap-4 text-ink-2"><dt>{label}</dt><dd>{value}</dd></div>)}
        <div className="flex justify-between gap-4 border-t border-line-2 pt-2 text-base font-medium"><dt>Total</dt><dd>{money(i.total)}</dd></div>
        {i.paid > 0 && <><div className="flex justify-between gap-4 text-ink-2"><dt>Paid</dt><dd>{money(i.paid)}</dd></div><div className="flex justify-between gap-4 font-medium"><dt>Left to pay</dt><dd>{money(i.left)}</dd></div></>}
      </dl>
      {company.payTo && <div className="mt-8 break-inside-avoid"><p className="text-[13px] text-ink-3">How to pay</p><p className="whitespace-pre-line break-words">{company.payTo}</p></div>}
      {i.note && <p className="mt-6 whitespace-pre-line break-words text-ink-2">{i.note}</p>}
    </article>
  );
}

// `start`: what is known already, for example from a bank statement.
export function PaymentForm({ invoice: i, start, onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title={`Payment for ${i.number}`}
      description={`${formatMoney(i.left, i.currency)} is left`}
      submitLabel="Save payment"
      initial={{ amount: i.left, date: localToday(), feeAmount: '', taxAmount: '', paymentMethod: '', account: '', accountAmount: '', note: '', ...start }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        { fields: [
          { name: 'amount', label: `Amount paid (${i.currency})`, type: 'number', required: true, max: i.left, hint: 'Before any fee or tax was taken off' },
          { name: 'date', label: 'Date', type: 'date', required: true, max: localToday() },
          { name: 'feeAmount', label: `Bank or platform fee (${i.currency})`, type: 'number', optional: true },
          { name: 'taxAmount', label: `Tax the client held back (${i.currency})`, type: 'number', optional: true },
        ] },
        { title: 'Where it arrived', fields: [
          ...accountFields(accounts, form, i.currency, 'Account'),
          { name: 'paymentMethod', label: 'Paid through', optional: true, placeholder: 'Wise, Payoneer, bank' },
          { name: 'note', label: 'Note', optional: true, maxLength: 300 },
        ] },
      ]}
    />
  );
}

export default function InvoiceView({ invoice: i, company, busy, run, onEdit, onOpen }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [paying, setPaying] = useState(false);
  const draft = i.status === 'draft';
  const open = i.status === 'sent' && i.left > 0;

  const send = async () => {
    if (await confirm({ title: 'Mark this invoice as sent?', body: `It gets the next invoice number and can no longer be changed. Then save it as a PDF and send it to ${i.clientName} yourself.`, action: 'Mark as sent', danger: false })) run(() => invoicesAPI.send(i._id), 'The invoice has its number. Send the PDF to the client');
  };
  const remind = async () => {
    const note = await confirm({ title: 'Record a reminder', body: 'This does not send anything. Write down that you reminded the client, so others can see it.', action: 'Save', danger: false, input: { label: 'What you agreed', required: true } });
    if (note) run(() => invoicesAPI.remind(i._id, note), 'Reminder saved');
  };
  const voidIt = async () => {
    const reason = await confirm({ title: `Make ${i.number} void?`, body: 'It keeps its number, but nobody has to pay it.', action: 'Make void', input: { label: 'Why', required: true } });
    if (reason) run(() => invoicesAPI.void(i._id, reason), 'The invoice is void');
  };
  const remove = async () => {
    if ((await confirm({ title: 'Delete this draft?', body: 'It has not been sent, so nothing else changes.' })) && (await run(() => invoicesAPI.delete(i._id), 'Draft deleted'))) onOpen(null);
  };
  const copy = () => run(async () => {
    const res = await invoicesAPI.copy(i._id);
    onOpen(res.data.data._id);
  }, 'Copied as a new draft');

  return (
    <>
      {paying && <PaymentForm invoice={i} onClose={() => setPaying(false)} onSave={async (form) => { await invoicesAPI.pay(i._id, form); toast.success('Payment saved'); run(async () => {}); }} />}
      <Printable><Paper invoice={i} company={company} /></Printable>
      <PageHeader
        title={i.number || 'Draft invoice'}
        back={{ href: '/accounts?tab=invoices', label: 'Invoices' }}
        description={[i.clientName, i.project?.name].filter(Boolean).join(', ')}
        actions={
          <>
            <StatusBadge status={i.state} />
            {draft && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}
            {!draft && <button type="button" disabled={busy} onClick={copy} className="btn-quiet">Copy as new</button>}
            {i.status === 'sent' && !i.payments.length && <button type="button" disabled={busy} onClick={voidIt} className="btn-quiet">Make void</button>}
            <button type="button" onClick={() => printAs(i.number || 'Draft invoice')} className="btn-secondary"><Printer size={16} strokeWidth={1.5} /> Print or save as PDF</button>
            {i.status === 'sent' && <Link href={`/documents?about=invoice&record=${i._id}`} className="btn-secondary">{managesPaper(user) ? 'On letterhead' : 'Open in the editor'}</Link>}
            {i.status === 'sent' && <Link href={`/email?about=invoice&record=${i._id}`} className="btn-secondary">Write an email</Link>}
            {draft && <button type="button" onClick={onEdit} className="btn-secondary">Edit</button>}
            {draft && <button type="button" disabled={busy} onClick={send} className="btn-primary">Mark as sent</button>}
            {open && <button type="button" onClick={() => setPaying(true)} className="btn-primary">Record payment</button>}
          </>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="card p-6 sm:p-10 xl:col-span-2"><Paper invoice={i} company={company} /></div>
        <div className="space-y-6">
          {i.status === 'void' && <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">Void: {i.voidReason}</p>}
          <Card title="Payments" flush>
            {i.payments.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {i.payments.map((p) => <li key={p._id} className="flex items-baseline justify-between gap-4 px-5 py-3"><span>{shortDate(p.date)}{(p.feeAmount > 0 || p.taxAmount > 0) && <span className="block text-[13px] text-ink-3">{formatMoney(p.netAmount, p.currency)} after fee and tax</span>}</span><span className="font-medium">{formatMoney(p.amount, p.currency)}</span></li>)}
              </ul>
            ) : <p className="px-5 pb-5 text-ink-3">Nothing paid yet.</p>}
          </Card>
          {!draft && (open || i.reminders.length > 0) && (
            <Card title="Reminders" action={open && <button type="button" disabled={busy} onClick={remind} className="btn-secondary btn-sm">Record a reminder</button>} flush>
              {i.reminders.length ? (
                <ul className="divide-y divide-line border-t border-line">{i.reminders.map((r) => <li key={r.at} className="px-5 py-3"><p className="break-words">{r.note}</p><p className="text-[13px] text-ink-3">{[r.by?.name, shortDate(r.at)].filter(Boolean).join(', ')}</p></li>)}</ul>
              ) : <p className="px-5 pb-5 text-ink-3">No reminders yet.</p>}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
