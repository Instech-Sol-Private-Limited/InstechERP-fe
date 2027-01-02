'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { expensesAPI } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useAddParam } from '../hooks/useTab';
import { useMoney } from '../hooks/useMoney';
import { canSeeSalaries, runsAccounts } from '../lib/roles';
import { errorText, formatMonth, localToday, sentence, shortDate, thisMonth, toDateInput } from '../lib/people';
import { useConfirm } from './Confirm';
import MonthPicker from './MonthPicker';
import RecordForm from './RecordForm';
import { accountFields, useAccounts, useDoubleCheck } from './accounts/money';
import RecordView from './accounts/RecordView';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, SearchInput, Segmented, StatusBadge } from './ui';

const CATEGORIES = ['software', 'office', 'salary', 'marketing', 'internet', 'equipment', 'tax', 'travel', 'utilities', 'rent', 'maintenance', 'other'];
// Made by, or approved through, the Accounts department, which is also where they change.
const ORIGIN = { staff_loan: 'Advance or loan', settlement: 'Final settlement', tax_deposit: 'Tax deposit', company_loan: 'Company loan' };
const viaAccounts = (e) => !!e.origin || ['waiting', 'rejected', 'approved'].includes(e.approval?.status);
const categoriesFor = (user) => CATEGORIES.filter((c) => canSeeSalaries(user) || c !== 'salary');
export const blankExpense = () => ({ title: '', category: 'office', amount: '', currency: 'PKR', date: localToday(), paidBy: '', paymentMethod: 'Bank Transfer', vendor: '', status: 'paid', note: '', link: '', account: '', accountAmount: '' });

export function ExpenseForm({ expense, onClose, onSave }) {
  const { user } = useAuth();
  const categories = categoriesFor(user);
  const knows = runsAccounts(user);
  const accounts = useAccounts(knows);
  return (
    <RecordForm
      title={expense._id ? 'Edit expense' : 'Add expense'}
      submitLabel={expense._id ? 'Save changes' : 'Add expense'}
      initial={expense}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        {
          fields: [
            { name: 'title', label: 'What was it for', required: true, wide: true, maxLength: 120, placeholder: 'Office rent' },
            { name: 'amount', label: 'Amount', type: 'number', required: true },
            { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
            { name: 'category', label: 'Category', options: categories.map((c) => [c, sentence(c)]) },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'status', label: 'Status', options: [['paid', 'Paid'], ['pending', 'Pending']] },
            { name: 'paymentMethod', label: 'Payment method' },
            ...(knows && form.status === 'paid' ? accountFields(accounts, form, form.currency) : []),
          ],
        },
        {
          title: 'Details',
          fields: [
            { name: 'vendor', label: 'Paid to', optional: true, placeholder: 'Shop or supplier' },
            { name: 'paidBy', label: 'Paid by', optional: true, placeholder: 'Who paid' },
            { name: 'link', label: 'Link to the receipt', type: 'url', optional: true, wide: true, placeholder: 'https://', maxLength: 500 },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
          ],
        },
      ]}
    />
  );
}

// The one place to add, find and correct expenses. `children` sits between the title and the list.
export default function ExpensesPanel({ description, onChanged, children }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const categories = categoriesFor(user);
  const checkDouble = useDoubleCheck();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [rate, setRate] = useState();
  const [month, setMonth] = useState(thisMonth());
  const [period, setPeriod] = useState('month');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const money = useMoney(rate);
  const knows = runsAccounts(user);
  useAddParam(() => setEditing(blankExpense()));

  const wanted = useRef();
  const load = useCallback(async () => {
    const key = period === 'month' ? month : 'all';
    wanted.current = key;
    setFailed(false);
    try {
      const { data } = await expensesAPI.list({ month: period === 'month' ? month : undefined, limit: 1000 });
      if (wanted.current !== key) return;
      setRate(data.currencySettings?.usdToPkrRate);
      setRows(data.data || []);
    } catch {
      setFailed(true);
    }
  }, [month, period]);
  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(
    () => (rows || []).filter((e) => (!category || e.category === category) && (!status || e.status === status) && `${e.title} ${e.vendor} ${e.note || ''} ${e.paidBy}`.toLowerCase().includes(query.trim().toLowerCase())),
    [rows, category, status, query],
  );
  const total = shown.reduce((s, e) => s + Number(e.amountPKR ?? e.amount ?? 0), 0);
  const changed = () => {
    load();
    onChanged?.();
  };

  const save = async (form) => {
    const data = Object.fromEntries(Object.keys(blankExpense()).map((k) => [k, form[k] ?? '']));
    if (form._id) await expensesAPI.update(form._id, data);
    else {
      const sure = knows && form.category !== 'salary' ? await checkDouble(data) : {};
      if (!sure) return false;
      await expensesAPI.create({ ...data, ...sure });
    }
    toast.success(form._id ? 'Expense updated' : 'Expense added');
    changed();
    return true;
  };
  const remove = async (e) => {
    if (!(await confirm({ title: `Delete ${e.title}?`, body: `This removes ${money.text(e.amount, e.currency)} from your records.` }))) return;
    try {
      await expensesAPI.delete(e._id);
      toast.success('Expense deleted');
      changed();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the expense'));
    }
  };
  // What Accounts made can be read here, and changes on their own pages.
  const open = (e) => (viaAccounts(e) ? setViewing(e) : setEditing({ ...blankExpense(), ...e, date: toDateInput(e.date) || localToday() }));
  const add = <button type="button" onClick={() => setEditing(blankExpense())} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add expense</button>;

  return (
    <>
      <PageHeader title="Expenses" description={description} actions={add} />
      {editing && (
        <ExpenseForm expense={editing} onClose={() => setEditing(null)} onSave={save} />
      )}
      {viewing && (
        <RecordView
          title={viewing.title}
          note="This came through Accounts, so it changes there and not here."
          onClose={() => setViewing(null)}
          rows={[
            ['Amount', money.show(viewing.amount, viewing.currency || 'PKR')],
            ['Status', viewing.approval?.status === 'waiting' ? 'Waiting for approval' : sentence(viewing.status)],
            ['Kind', ORIGIN[viewing.origin]],
            ['Category', sentence(viewing.category)],
            ['Date', shortDate(viewing.date)],
            ['Paid to', viewing.vendor],
            ['Paid by', viewing.paidBy],
            ['Paid through', viewing.paymentMethod],
            ['Note', viewing.note],
          ]}
        />
      )}
      <div className="space-y-6">
        {children}
        {failed ? (
          <LoadError what="expenses" onRetry={load} />
        ) : (
          <Card flush>
            <div className="filters border-b border-line p-4">
              <SearchInput value={query} onChange={setQuery} placeholder="Search expenses" className="sm:w-56" />
              <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="input w-auto flex-1 sm:flex-none">
                <option value="">All categories</option>
                {[...categories, 'interest'].map((c) => <option key={c} value={c}>{sentence(c)}</option>)}
              </select>
              <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto flex-1 sm:flex-none">
                <option value="">Paid and pending</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
              <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                <Segmented label="Period" value={period} onChange={setPeriod} items={[['month', 'Month'], ['all', 'All time']]} />
                {period === 'month' && <MonthPicker value={month} onChange={setMonth} />}
              </div>
            </div>
            {!rows ? (
              <Loading />
            ) : (
              <>
                <DataTable
                  label="Expenses"
                  rows={shown}
                  columns={[
                    { label: 'Expense', cell: (e) => <span className="block min-w-0"><span className="block font-medium">{e.title}</span><span className="text-[13px] text-ink-3">{ORIGIN[e.origin] || e.vendor || 'No supplier'}</span></span> },
                    { label: 'Category', cell: (e) => sentence(e.category) },
                    { label: 'Date', cell: (e) => <span className="whitespace-nowrap">{shortDate(e.date)}</span> },
                    { label: 'Paid by', wide: true, cell: (e) => <span>{e.paidBy || '—'}{e.paymentMethod && <span className="block text-[13px] text-ink-3">{e.paymentMethod}</span>}</span> },
                    { label: 'Status', cell: (e) => (e.approval?.status === 'waiting' ? <Badge tone="warn" dot>Waiting for approval</Badge> : <StatusBadge status={e.status} />) },
                    { label: 'Amount', right: true, cell: (e) => <span className="font-medium text-ink">{money.show(e.amount, e.currency || 'PKR')}</span> },
                  ]}
                  onOpen={open}
                  actions={(e) => (viaAccounts(e) ? <button type="button" onClick={() => open(e)} className="btn-secondary btn-sm">View</button> :
                    <>
                      <button type="button" onClick={() => open(e)} className="btn-secondary btn-sm">Edit</button>
                      <IconButton icon={Trash2} label={`Delete ${e.title}`} onClick={() => remove(e)} />
                    </>
                  )}
                  empty={<Empty title={rows.length ? 'No expenses match' : `No expenses ${period === 'month' ? `in ${formatMonth(month)}` : 'yet'}`} action={!rows.length && add}>{rows.length ? 'Try another word, category or status.' : 'Add rent, software, bills and anything else you pay for.'}</Empty>}
                />
                {!!shown.length && <div className="flex items-start justify-between border-t border-line bg-canvas px-4 py-3"><span className="text-ink-2">Total of {shown.length}</span><span className="text-right font-medium">{money.show(total, 'PKR')}</span></div>}
              </>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
