'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { bdMoneyAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { namesFor } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../ui';

function MoneyForm({ record, data, onClose, onSave }) {
  const out = record.kind === 'withdrawal';
  const edit = !!record._id;
  return (
    <RecordForm
      title={`${edit ? 'Edit' : 'Add'} ${out ? 'withdrawal' : 'connects bought'}`}
      initial={{ day: record.day || data.today, profile: record.profile || (data.profiles.length === 1 ? data.profiles[0] : ''), amount: record.amount ?? '', fee: record.fee ?? '', expectedOn: record.expectedOn || '', arrivedOn: record.arrivedOn || '', note: record.note || '' }}
      onClose={onClose}
      onSave={onSave}
      summary={out ? (f) => <p className="text-ink-2">Arrives: <span className="font-medium text-ink">{formatMoney(Number(f.amount || 0) - Number(f.fee || 0))}</span></p> : undefined}
      sections={[{ fields: [
        { name: 'day', label: out ? 'Withdrawn on' : 'Bought on', type: 'date', required: true, max: data.today },
        data.profiles.length ? { name: 'profile', label: 'Profile', required: true, options: namesFor(data.profiles, record.profile) } : { name: 'profile', label: 'Profile', required: true, maxLength: 60 },
        { name: 'amount', label: 'Amount in USD', type: 'number', required: true },
        out && { name: 'fee', label: 'Withdrawal fee in USD', type: 'number', optional: true },
        out && { name: 'expectedOn', label: 'Should arrive on', type: 'date', optional: true },
        out && { name: 'arrivedOn', label: 'Arrived on', type: 'date', optional: true, max: data.today },
        { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
      ].filter(Boolean) }]}
    />
  );
}

export default function MoneyPanel() {
  const { data, failed, busy, load, run } = useRecords(bdMoneyAPI.list);
  const confirm = useConfirm();
  const [kind, setKind] = useState('connects');
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="connects and withdrawals" onRetry={load} />;
  if (!data) return <PageLoading />;
  const out = kind === 'withdrawal';
  const rows = data.records.filter((r) => r.kind === kind);
  const remove = async (r) => {
    if (await confirm({ title: 'Delete this line?', body: `${formatMoney(r.amount)}, ${r.profile}` })) run(() => bdMoneyAPI.delete(r._id), 'Deleted');
  };
  return (
    <>
      {editing && <MoneyForm record={editing} data={data} onClose={() => setEditing(null)} onSave={(f) => run(() => (editing._id ? bdMoneyAPI.update(editing._id, f) : bdMoneyAPI.create({ ...f, kind })), 'Saved')} />}
      <PageHeader title="Upwork money" description="Connects bought and withdrawals of each profile. BD's own record: it does not change the bank balance or the expenses in Accounts" actions={<button type="button" onClick={() => setEditing({ kind })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> {out ? 'Add withdrawal' : 'Add connects'}</button>} />
      <Tabs label="Which record" className="mb-6" value={kind} onChange={setKind} items={[['connects', 'Connects bought'], ['withdrawal', 'Withdrawals']].map(([id, label]) => [id, label, data.records.filter((r) => r.kind === id).length])} />
      <Card flush>
        <DataTable
          label={out ? 'Withdrawals' : 'Connects bought'}
          rows={rows}
          columns={[
            { label: 'Day', cell: (r) => <span><span className="font-medium">{dayText(r.day)}</span>{r.note && <span className="block text-[13px] text-ink-3">{r.note}</span>}</span> },
            { label: 'Profile', cell: (r) => r.profile },
            { label: 'Amount', right: true, cell: (r) => formatMoney(r.amount) },
            out && { label: 'Fee', right: true, cell: (r) => formatMoney(r.fee) },
            out && { label: 'Arrives', right: true, cell: (r) => formatMoney(r.amount - r.fee) },
            out && { label: 'Status', cell: (r) => (r.arrivedOn ? <Badge tone="good" dot>Arrived {dayText(r.arrivedOn)}</Badge> : <Badge tone={r.expectedOn && r.expectedOn < data.today ? 'bad' : 'info'} dot>{r.expectedOn ? `Expected ${dayText(r.expectedOn)}` : 'On its way'}</Badge>) },
          ].filter(Boolean)}
          actions={(r) => (
            <>
              {out && !r.arrivedOn && <button type="button" disabled={busy} onClick={() => run(() => bdMoneyAPI.update(r._id, { arrivedOn: data.today }), 'Marked as arrived')} className="btn-secondary btn-sm">Arrived</button>}
              <IconButton icon={Pencil} label="Edit" onClick={() => setEditing(r)} />
              <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => remove(r)} />
            </>
          )}
          empty={<Empty title={out ? 'No withdrawals yet' : 'No connects bought yet'} />}
        />
      </Card>
    </>
  );
}
