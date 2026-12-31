'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { balanceAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { PROPERTY_KINDS } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { localToday, plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';

const pkr = (n) => formatMoney(n, 'PKR');
const KIND = Object.fromEntries(PROPERTY_KINDS);
// A first idea of how long something lasts. Accounts can change it.
const LASTS = { computer: 36, furniture: 60, vehicle: 60, property: 0, software: 36, deposit: 0, other: 36 };
const life = (months) => (!months ? 'Keeps its value' : months % 12 ? plural(months, 'month') : plural(months / 12, 'year'));

function PropertyForm({ item, onClose, onSave }) {
  return (
    <RecordForm
      title={item._id ? `Edit ${item.name}` : 'Add property'}
      description="It is worth a bit less every month, until nothing is left"
      submitLabel={item._id ? 'Save changes' : 'Add'}
      initial={{ name: '', kind: 'computer', amount: '', boughtOn: localToday(), months: 36, note: '', ...item, goneOn: item.goneOn || '' }}
      derive={(patch) => (patch.kind ? { months: LASTS[patch.kind] } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'name', label: 'What it is', required: true, wide: true, maxLength: 120, placeholder: 'Dell laptop' },
        { name: 'kind', label: 'Kind', options: PROPERTY_KINDS },
        { name: 'amount', label: form.kind === 'deposit' ? 'Amount paid (PKR)' : 'What it cost (PKR)', type: 'number', required: true, min: 1 },
        { name: 'boughtOn', label: form.kind === 'deposit' ? 'Paid on' : 'Bought on', type: 'date', required: true, max: localToday() },
        form.kind !== 'deposit' && { name: 'months', label: 'Lasts how many months', type: 'number', step: 1, max: 600, required: true, hint: '0 if it keeps its value' },
        item._id && { name: 'goneOn', label: form.kind === 'deposit' ? 'Paid back to you on' : 'Sold or thrown away on', type: 'date', max: localToday(), optional: true, wide: true, hint: 'From this day it no longer counts' },
        { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 300 },
      ].filter(Boolean) }]}
    />
  );
}

export default function PropertyList() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(balanceAPI.assets);
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="the company property" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { assets, missing } = data;
  const here = assets.filter((a) => !a.goneOn || a.goneOn > localToday());
  const save = async (form) => {
    await (form._id ? balanceAPI.updateAsset(form._id, form) : balanceAPI.addAsset(form));
    toast.success(form._id ? 'Saved' : 'Added');
    run(async () => {});
  };
  const remove = async (a) => {
    if (await confirm({ title: `Delete ${a.name}?`, body: 'Only for something entered by mistake. If it was sold or thrown away, edit it and enter the day.' })) run(() => balanceAPI.deleteAsset(a._id), 'Deleted');
  };
  return (
    <>
      {editing && <PropertyForm item={editing} onClose={() => setEditing(null)} onSave={save} />}
      <PageHeader title="Company property" description="Laptops, furniture, vehicles and deposits that are still worth money" actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add property</button>} />
      <div className="space-y-6">
        {!!missing.length && (
          <Card title="Bought, but not on the list" description="From your equipment expenses. Skip what is too small to count" flush>
            <DataTable
              label="Bought, but not on the list"
              rows={missing}
              columns={[
                { label: 'What', cell: (e) => <span><span className="block font-medium">{e.title}</span><span className="block text-[13px] text-ink-3">{e.vendor}</span></span> },
                { label: 'Bought', cell: (e) => <span className="whitespace-nowrap">{shortDate(e.day)}</span> },
                { label: 'Cost', right: true, cell: (e) => <span className="whitespace-nowrap font-medium text-ink">{pkr(e.amount)}</span> },
              ]}
              actions={(e) => (
                <>
                  <button type="button" disabled={busy} onClick={() => run(() => balanceAPI.skipAsset(e._id), 'Skipped')} className="btn-quiet btn-sm">Skip</button>
                  <button type="button" onClick={() => setEditing({ name: e.title, amount: e.amount, boughtOn: e.day, expense: e._id })} className="btn-secondary btn-sm">Add</button>
                </>
              )}
            />
          </Card>
        )}
        {!!here.length && (
          <Stats columns={2}>
            <Stat label="Worth today" value={pkr(here.reduce((s, a) => s + a.worth, 0))} />
            <Stat label="What it cost" value={pkr(here.reduce((s, a) => s + a.amount, 0))} />
          </Stats>
        )}
        <Card flush>
          <DataTable
            label="Company property"
            rows={assets}
            columns={[
              { label: 'What', cell: (a) => <span><span className="block break-words font-medium">{a.name}</span><span className="block text-[13px] text-ink-3">{[KIND[a.kind], a.note].filter(Boolean).join(', ')}</span></span> },
              { label: 'Bought', cell: (a) => <span className="whitespace-nowrap">{shortDate(a.boughtOn)}</span> },
              { label: 'Lasts', cell: (a) => (a.goneOn ? <Badge>Gone {shortDate(a.goneOn)}</Badge> : life(a.months)) },
              { label: 'Cost', right: true, cell: (a) => <span className="whitespace-nowrap">{pkr(a.amount)}</span> },
              { label: 'Worth today', right: true, cell: (a) => <span className="whitespace-nowrap font-medium text-ink">{pkr(a.worth)}</span> },
            ]}
            actions={(a) => <><IconButton icon={Pencil} label={`Edit ${a.name}`} onClick={() => setEditing(a)} /><IconButton icon={Trash2} label={`Delete ${a.name}`} disabled={busy} onClick={() => remove(a)} /></>}
            empty={<Empty title="Nothing on the list yet">Add what the company owned before the ERP. New equipment you buy shows up here by itself.</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
