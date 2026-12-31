'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { balanceAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading } from '../ui';
import { useAccounts } from './money';

const side = (m) => (m.to ? { into: true, account: m.to, amount: m.amountIn } : { into: false, account: m.from, amount: m.amountOut });

function MoneyForm({ onClose, onSave }) {
  const accounts = useAccounts();
  return (
    <RecordForm
      title="Owner money"
      description="It is no income and no expense, so the profit stays the same"
      submitLabel="Save"
      initial={{ side: 'in', account: '', amount: '', date: localToday(), note: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const chosen = accounts.find((a) => a._id === form.account);
        return [{ fields: [
          { name: 'side', label: 'What happened', wide: true, options: [['in', 'An owner put money into the company'], ['out', 'An owner took money out']] },
          { name: 'account', label: form.side === 'in' ? 'Into which account' : 'From which account', required: true, wide: true, options: [['', accounts.length ? 'Choose an account' : 'Add a bank account first'], ...accounts.map((a) => [a._id, `${a.name} (${a.currency})`])] },
          { name: 'amount', label: `Amount (${chosen?.currency || 'PKR'})`, type: 'number', required: true },
          { name: 'date', label: 'Date', type: 'date', required: true, max: localToday() },
          { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 200, hint: 'Such as which owner' },
        ] }];
      }}
    />
  );
}

export default function OwnerMoney() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(balanceAPI.ownerMoney);
  const [adding, setAdding] = useState(false);
  if (failed) return <LoadError what="owner money" onRetry={load} />;
  if (!data) return <PageLoading />;
  const remove = async (m) => {
    if (await confirm({ title: 'Delete this?', body: `${formatMoney(side(m).amount, side(m).account.currency)} on ${shortDate(m.date)}. The balance of ${side(m).account.name} changes too.` })) run(() => balanceAPI.deleteOwnerMoney(m._id), 'Deleted');
  };
  return (
    <>
      {adding && <MoneyForm onClose={() => setAdding(false)} onSave={async (form) => { await balanceAPI.addOwnerMoney(form); toast.success('Saved'); run(async () => {}); }} />}
      <PageHeader title="Owner money" description="What the owners put into the company or took out. If it has to be paid back, add it as a company loan instead" actions={<button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add</button>} />
      <Card flush>
        <DataTable
          label="Owner money"
          rows={data}
          columns={[
            { label: 'What', cell: (m) => <span><Badge tone={side(m).into ? 'good' : 'plain'} dot>{side(m).into ? 'Put in' : 'Taken out'}</Badge>{m.note && <span className="mt-1 block break-words text-[13px] text-ink-3">{m.note}</span>}</span> },
            { label: 'Date', cell: (m) => <span className="whitespace-nowrap">{shortDate(m.date)}</span> },
            { label: 'Account', cell: (m) => side(m).account.name },
            { label: 'Entered by', wide: true, cell: (m) => m.createdBy?.name || '—' },
            { label: 'Amount', right: true, cell: (m) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(side(m).amount, side(m).account.currency)}</span> },
          ]}
          actions={(m) => <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => remove(m)} />}
          empty={<Empty title="Nothing yet">When an owner puts money into the company or takes some out, add it here. Then it is not mistaken for income or an expense.</Empty>}
        />
      </Card>
    </>
  );
}
