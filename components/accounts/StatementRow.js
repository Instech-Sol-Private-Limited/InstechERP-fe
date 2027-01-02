'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { billsAPI, cashAPI, expensesAPI, invoicesAPI, statementsAPI } from '../../lib/api';
import { RECORD_KINDS, readable } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { errorText, plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { ExpenseForm, blankExpense } from '../ExpensesPanel';
import SidePanel from '../SidePanel';
import { Badge, SearchInput } from '../ui';
import { TransferForm } from './BankPanel';
import { PayForm } from './BillsPanel';
import { PaymentForm } from './InvoiceView';
import { useAccounts, useDoubleCheck } from './money';

const TAX = 0.35; // no supplier has more held back
const FEE = 0.15;
const ESTIMATE = 0.1; // how far the rate in Settings may be from the rate of the bank
const FIRST = 4;
const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
const wordsIn = (text, name) => String(name || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && text.toLowerCase().includes(w)).length;

// Open bills or invoices, the likeliest first. An amount that is a little lower is only likely with a usual tax rate, or
// when the bank names them.
function order(list, { line, currency, rate, totalOf, nameOf, short, rates = [] }) {
  const bank = Math.abs(line.amount);
  return list.map((item) => {
    const total = item.currency === currency ? totalOf(item) : item.currency === 'USD' ? totalOf(item) * rate : totalOf(item) / rate;
    const gap = (total - bank) / total;
    const words = wordsIn(line.text, nameOf(item));
    const own = gap > -0.0001 && (gap < 0.0001 || (words > 0 && gap <= short) || rates.some((r) => Math.abs(gap - r / 100) < 0.001));
    return { item, words, gap: Math.abs(gap), likely: item.currency === currency ? own : Math.abs(gap) <= (words ? ESTIMATE : ESTIMATE / 3) };
  }).sort((a, b) => b.likely - a.likely || b.words - a.words || a.gap - b.gap);
}

function Item({ title, detail, amount, action }) {
  return (
    <li className="flex items-start justify-between gap-4 px-4 py-3">
      <span className="min-w-0"><span className="block break-words font-medium">{title}</span><span className="block break-words text-[13px] text-ink-3">{detail}</span></span>
      <span className="flex shrink-0 flex-col items-end gap-1.5"><span className="whitespace-nowrap font-medium">{amount}</span>{action}</span>
    </li>
  );
}
const List = ({ children }) => <ul className="divide-y divide-line rounded-lg border border-line">{children}</ul>;
const Part = ({ title, children }) => <section className="space-y-3"><h3 className="font-semibold">{title}</h3>{children}</section>;

// Several records can be behind one row, such as salaries that were paid in one transfer.
function PickRecords({ line, records, show, busy, onMatch }) {
  const [chosen, setChosen] = useState([]);
  const [query, setQuery] = useState('');
  const fitting = records.filter((r) => !r.estimated && Math.sign(r.amount) === Math.sign(line.amount));
  const list = fitting.filter((r) => chosen.includes(r.key) || `${r.title} ${r.detail}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => days(a.day, line.day) - days(b.day, line.day)).slice(0, 50);
  const sum = fitting.filter((r) => chosen.includes(r.key)).reduce((s, r) => s + r.amount, 0);
  const fits = chosen.length > 0 && Math.abs(sum - line.amount) < (line.currency === 'PKR' ? 1 : 0.005);
  if (!fitting.length) return <p className="text-ink-3">Every {line.amount < 0 ? 'payment' : 'receipt'} in the ERP around this time is matched already.</p>;
  return (
    <div className="space-y-3">
      {fitting.length > 6 && <SearchInput value={query} onChange={setQuery} placeholder="Search" className="sm:w-full" />}
      <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
        {list.map((r) => (
          <li key={r.key}>
            <label className="flex items-start gap-3 px-4 py-2.5">
              <input type="checkbox" className="mt-1 shrink-0" checked={chosen.includes(r.key)} onChange={() => setChosen((c) => (c.includes(r.key) ? c.filter((k) => k !== r.key) : [...c, r.key]))} />
              <span className="min-w-0 flex-1"><span className="block break-words">{r.title}</span><span className="block text-[13px] text-ink-3">{[shortDate(r.day), readable(r.detail)].filter(Boolean).join(', ')}</span></span>
              <span className="whitespace-nowrap font-medium">{show(r.amount)}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-ink-2">{show(sum)} of {show(line.amount)} chosen</span>
        <button type="button" disabled={busy || !fits} onClick={() => onMatch(fitting.filter((r) => chosen.includes(r.key)))} className="btn-primary btn-sm">Match</button>
      </div>
    </div>
  );
}

// One row of the statement that has no record yet: find it, record it with the usual form, or set it aside.
export default function StatementRow({ line, check, onClose, onDone }) {
  const { account, records, rate } = check;
  const confirm = useConfirm();
  const checkDouble = useDoubleCheck();
  const accounts = useAccounts();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [more, setMore] = useState(false);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null); // bills or invoices that are still to be paid
  const out = line.amount < 0;
  const bank = Math.abs(line.amount);
  const show = (n, currency = account.currency) => formatMoney(n, currency);
  useEffect(() => {
    (out ? billsAPI : invoicesAPI).list().then((res) => setOpen(res.data.data)).catch(() => setOpen({ bills: [], invoices: [] }));
  }, [out]);

  const work = async (call, message) => {
    setBusy(true);
    try {
      await call();
      toast.success(message);
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
      setBusy(false);
    }
  };
  const match = (list) => statementsAPI.match(account._id, line._id, list.map(({ kind, id }) => ({ kind, id })));
  const use = (r) => work(async () => {
    // The record gets this account, and the amount as the bank shows it.
    if (r.how !== 'match') await cashAPI.link({ records: [{ kind: r.kind, id: r.id }], account: account._id, accountAmount: bank });
    await match([r]);
  }, 'Matched');
  const aside = async () => {
    const reason = await confirm({ title: 'Set this row aside?', body: 'For a row that needs no record of its own, such as a fee that is part of another one.', action: 'Set aside', danger: false, input: { label: 'Why', required: true } });
    if (reason) work(() => statementsAPI.aside(account._id, line._id, reason), 'Set aside');
  };
  // Saved first, in the usual way. If the match then fails, the record is there and the row stays open.
  const record = async (save) => {
    const saved = await save();
    if (!saved) return false;
    await match([saved]).then(() => toast.success('Saved and matched'), (err) => toast.error(`Saved, but not matched. ${errorText(err, 'Match it in the list.')}`));
    onDone();
    return true;
  };

  const close = () => setForm(null);
  const where = { account: account._id, accountAmount: bank };
  if (form?.kind === 'expense') {
    return <ExpenseForm expense={{ ...blankExpense(), ...where, title: line.text.slice(0, 120), amount: bank, currency: account.currency, date: line.day }} onClose={close} onSave={(data) => record(async () => {
      const sure = data.category === 'salary' ? {} : await checkDouble(data);
      return sure && { kind: 'expense', id: (await expensesAPI.create({ ...data, ...sure })).data.data._id };
    })} />;
  }
  if (form?.kind === 'transfer') {
    const start = { date: line.day, note: line.text.slice(0, 200), from: out ? account._id : '', to: out ? '' : account._id, amountOut: out ? bank : '', amountIn: out ? '' : bank };
    return <TransferForm accounts={accounts} start={start} onClose={close} onSave={(data) => record(async () => ({ kind: 'transfer', id: (await cashAPI.transfer(data)).data.data._id }))} />;
  }
  if (form?.kind === 'bill') {
    const b = form.item;
    const held = b.currency === account.currency ? Math.round((b.amount - bank) * 100) / 100 : 0;
    return <PayForm bill={b} withholdTax={open.withholdTax} withholding={open.withholding} start={{ ...where, paidOn: line.day, ...(b.currency === account.currency && { taxWithheld: held > 0 ? held : '' }) }} onClose={close} onSave={(data) => record(async () => { await billsAPI.pay(b._id, data); return { kind: 'expense', id: b._id }; })} />;
  }
  if (form?.kind === 'invoice') {
    const i = form.item;
    const same = i.currency === account.currency;
    const fee = same ? Math.round((i.left - bank) * 100) / 100 : 0;
    const whole = !same || fee <= i.left * FEE;
    return <PaymentForm invoice={i} start={{ ...where, date: line.day, amount: whole ? i.left : bank, feeAmount: whole && fee > 0 ? fee : '' }} onClose={close} onSave={(data) => record(async () => ({ kind: 'payment', id: (await invoicesAPI.pay(i._id, data)).data.data._id }))} />;
  }

  const shared = { line, currency: account.currency, rate };
  const list = !open ? [] : out
    ? order(open.bills.filter((b) => b.status === 'pending'), { ...shared, totalOf: (b) => b.amount, nameOf: (b) => `${b.title} ${b.vendor}`, short: TAX, rates: open.withholding.flatMap((w) => [w.filer, w.nonFiler]).filter(Boolean) })
    : order(open.invoices.filter((i) => i.left > 0 && i.status === 'sent'), { ...shared, totalOf: (i) => i.left, nameOf: (i) => `${i.number} ${i.clientName} ${i.project?.name || ''}`, short: FEE });
  const likely = list.filter((x) => x.likely).slice(0, FIRST);
  const shown = more ? list : likely;
  const unpaid = ({ item: x }) => (out ? (
    <Item key={x._id} title={x.title} detail={[x.vendor, x.dueDate && `pay by ${shortDate(x.dueDate)}`].filter(Boolean).join(', ')} amount={show(x.amount, x.currency)} action={['waiting', 'rejected'].includes(x.approval?.status) ? <Badge tone="warn">Not approved yet</Badge> : <button type="button" disabled={busy} onClick={() => setForm({ kind: 'bill', item: x })} className="btn-secondary btn-sm">Pay this bill</button>} />
  ) : (
    <Item key={x._id} title={x.number} detail={[x.clientName, x.project?.name].filter(Boolean).join(', ')} amount={show(x.left, x.currency)} action={<button type="button" disabled={busy} onClick={() => setForm({ kind: 'invoice', item: x })} className="btn-secondary btn-sm">Record payment</button>} />
  ));
  const HOW = { match: 'Match', amount: 'Use the bank amount', link: 'Link and match' };
  return (
    <SidePanel
      label={line.text || 'Row of the statement'}
      title={<><h2 className="break-words text-lg font-semibold leading-7">{line.text || 'No text'}</h2><p className="text-ink-2"><span className="font-medium text-ink">{show(bank)}</span> {out ? 'went out' : 'came in'} on {shortDate(line.day)}</p></>}
      onClose={onClose}
      footer={<button type="button" disabled={busy} onClick={aside} className="btn-secondary">Set aside</button>}
    >
      <div className="space-y-7">
        {line.lost && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">This row was matched, but the record was changed or deleted since.</p>}
        <Part title="Already in the ERP?">
          {line.suggested.length > 0 && !picking && (
            <List>{line.suggested.map((r) => <Item key={r.key} title={r.title} detail={[RECORD_KINDS[r.kind], shortDate(r.day), readable(r.detail), { amount: 'the amount is an estimate', link: 'not linked to an account yet' }[r.how]].filter(Boolean).join(', ')} amount={show(Math.abs(r.amount), r.currency)} action={<button type="button" disabled={busy} onClick={() => use(r)} className="btn-primary btn-sm">{HOW[r.how]}</button>} />)}</List>
          )}
          {!line.suggested.length && !picking && <p className="text-ink-3">Nothing with this amount around that day.</p>}
          {picking ? <PickRecords line={{ ...line, currency: account.currency }} records={records} show={(n) => show(Math.abs(n))} busy={busy} onMatch={(r) => work(() => match(r), 'Matched')} /> : <button type="button" onClick={() => setPicking(true)} className="btn-quiet btn-sm -ml-2">Choose other records, or several</button>}
        </Part>
        <Part title="Not in the ERP yet?">
          {shown.length > 0 && <List>{shown.map(unpaid)}</List>}
          {list.length > likely.length && <button type="button" onClick={() => setMore(!more)} className="btn-quiet btn-sm -ml-2">{more ? 'Show fewer' : `Show ${likely.length ? 'all' : 'the'} ${plural(list.length, out ? 'open bill' : 'unpaid invoice')}`}</button>}
          <div className="flex flex-wrap gap-2">
            {out && <button type="button" disabled={busy} onClick={() => setForm({ kind: 'expense' })} className="btn-secondary">Add an expense</button>}
            <button type="button" disabled={busy} onClick={() => setForm({ kind: 'transfer' })} className="btn-secondary">{out ? 'Moved to another account' : 'Came from another account'}</button>
          </div>
          <p className="text-[13px] text-ink-3">{out ? 'Salaries, loans and tax deposits are recorded on their own pages. Come back afterwards to match them.' : 'Money from owners, lenders and employees is recorded on its own page. Come back afterwards to match it.'}</p>
        </Part>
      </div>
    </SidePanel>
  );
}
