'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { expenseRequestsAPI } from '../lib/api';
import { EXPENSE_REQUEST_CATEGORIES } from '../lib/approvals';
import { formatMoney } from '../lib/currency';
import { BUY_STATES } from '../lib/operations';
import { errorText, formatDay, localToday, sentence } from '../lib/people';
import { RequestStatus, Steps } from './approvals';
import { useConfirm } from './Confirm';
import RecordForm from './RecordForm';
import { Badge, Card, Empty, LoadError, Loading } from './ui';

const blank = () => ({ title: '', amount: '', currency: 'PKR', category: 'equipment', date: localToday(), vendor: '', receiptLink: '', note: '', buyer: 'me' });

// The signed-in person's own requests for money.
export default function ExpenseRequests({ asking, setAsking }) {
  const confirm = useConfirm();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await expenseRequestsAPI.list()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const send = async ({ buyer, ...form }) => {
    await expenseRequestsAPI.create({ ...form, amount: Number(form.amount), buy: buyer === 'operations' });
    toast.success('Request sent for approval');
    load();
  };
  const cancel = async (r) => {
    if (!(await confirm({ title: 'Cancel this request?', body: `${r.title}, ${formatMoney(r.amount, r.currency)}`, action: 'Cancel request' }))) return;
    try {
      await expenseRequestsAPI.cancel(r._id);
      toast.success('Request cancelled');
    } catch (err) {
      toast.error(errorText(err, 'Could not cancel the request'));
    }
    load();
  };

  return (
    <>
      {asking && (
        <RecordForm
          title="Request an expense"
          description="For something you paid for, or need the company to pay for"
          submitLabel="Send for approval"
          initial={blank()}
          onClose={() => setAsking(false)}
          onSave={send}
          sections={[
            {
              fields: [
                { name: 'buyer', label: 'Who buys it', wide: true, options: [['me', 'I buy it, or bought it already'], ['operations', 'Operations buys it for me']] },
                { name: 'title', label: 'What is it for', required: true, wide: true, maxLength: 120, placeholder: 'Laptop charger' },
                { name: 'amount', label: 'Amount', type: 'number', required: true, min: 0.01 },
                { name: 'currency', label: 'Currency', options: [['PKR', 'PKR'], ['USD', 'USD']] },
                { name: 'category', label: 'Category', options: EXPENSE_REQUEST_CATEGORIES.map((c) => [c, sentence(c)]) },
                { name: 'date', label: 'Date', type: 'date', required: true },
                { name: 'vendor', label: 'Paid to', optional: true, maxLength: 120, placeholder: 'Shop or supplier' },
                { name: 'receiptLink', label: 'Link to the receipt', type: 'url', optional: true, maxLength: 500, placeholder: 'https://' },
                { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500 },
              ],
            },
          ]}
        />
      )}
      {failed ? (
        <LoadError what="your expense requests" onRetry={load} />
      ) : (
        <Card flush>
          {!rows ? (
            <Loading />
          ) : !rows.length ? (
            <Empty title="No expense requests yet" action={<button type="button" onClick={() => setAsking(true)} className="btn-secondary">Request an expense</button>}>Ask here when you spent money for work, or need something bought.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r._id} className="flex items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-medium">{r.title}, {formatMoney(r.amount, r.currency)}</p>
                    <p className="text-ink-2">{sentence(r.category)}, {formatDay(r.date)}</p>
                    {r.note && <p className="mt-1 break-words text-ink-3">{r.note}</p>}
                    <Steps request={r} />
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <RequestStatus request={r} />
                    {r.status === 'approved' && r.buy && <Badge tone={BUY_STATES[r.buy.state][1]}>{r.buy.state === 'open' ? 'Operations will order it' : r.buy.state === 'ordered' && r.buy.expectedOn ? `Arrives by ${formatDay(r.buy.expectedOn)}` : BUY_STATES[r.buy.state][0]}</Badge>}
                    {r.status === 'approved' && r.expense && <Badge tone={r.expense.status === 'paid' ? 'good' : 'plain'}>{r.expense.status === 'paid' ? 'Paid' : 'Not paid yet'}</Badge>}
                    {r.status === 'pending' && <button type="button" onClick={() => cancel(r)} className="btn-quiet btn-sm">Cancel</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
