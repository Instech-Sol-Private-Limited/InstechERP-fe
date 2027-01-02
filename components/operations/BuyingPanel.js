'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { operationsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { BUY_STATES } from '../../lib/operations';
import { formatDay, localToday, plural, sentence, shortDate } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import MoreMenu from '../MoreMenu';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Segmented } from '../ui';

const SHOW = {
  open: (r) => r.status === 'approved' && r.buy.state === 'open',
  ordered: (r) => r.status === 'approved' && r.buy.state === 'ordered',
  pending: (r) => r.status === 'pending',
  closed: (r) => r.status === 'approved' && ['arrived', 'dropped'].includes(r.buy.state),
};
const NOTHING = { open: 'Nothing to buy', ordered: 'Nothing is on the way', pending: 'Nothing waits for a yes', closed: 'Nothing bought yet' };

function OrderForm({ request: r, onClose, onSave }) {
  return (
    <RecordForm
      title={r.buy.state === 'ordered' ? 'Change the order' : 'Mark as ordered'}
      description={`${r.title}, up to ${formatMoney(r.amount, r.currency)}. ${r.requesterName} gets a message`}
      submitLabel="Save"
      initial={{ from: r.buy.from || r.vendor || '', orderedOn: r.buy.orderedOn || localToday(), expectedOn: r.buy.expectedOn || '', note: r.buy.note || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'from', label: 'Ordered from', optional: true, wide: true, maxLength: 120, placeholder: 'Shop or supplier' },
        { name: 'orderedOn', label: 'Ordered on', type: 'date', required: true, max: localToday() },
        { name: 'expectedOn', label: 'Should arrive by', type: 'date', optional: true, min: form.orderedOn || undefined, hint: 'You get a reminder when it is late' },
        { name: 'note', label: 'Note', type: 'textarea', optional: true, wide: true, maxLength: 300, placeholder: 'Order number' },
      ] }]}
    />
  );
}

const blank = (name) => ({ name, tag: '', warrantyUntil: '' });
function Items({ items, onChange }) {
  const change = (i, patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-4">
      {items.map((x, i) => (
        <fieldset key={i} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2">
          <legend className="sr-only">Thing {i + 1}</legend>
          <label className="sm:col-span-2"><span className="mb-1.5 flex items-center justify-between text-[13px] text-ink-2">What it is{items.length > 1 && <IconButton icon={Trash2} label={`Remove thing ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))} />}</span><input className="input" required maxLength={90} value={x.name} onChange={(e) => change(i, { name: e.target.value })} /></label>
          <label><span className="mb-1.5 block text-[13px] text-ink-2">Serial number <span className="text-ink-3">(optional)</span></span><input className="input" maxLength={90} value={x.tag} onChange={(e) => change(i, { tag: e.target.value })} /></label>
          <label><span className="mb-1.5 block text-[13px] text-ink-2">Warranty until <span className="text-ink-3">(optional)</span></span><input className="input" type="date" value={x.warrantyUntil} onChange={(e) => change(i, { warrantyUntil: e.target.value })} /></label>
        </fieldset>
      ))}
      {items.length < 50 && <button type="button" onClick={() => onChange([...items, blank(items.at(-1).name)])} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> One more</button>}
    </div>
  );
}

function ArriveForm({ request: r, onClose, onSave }) {
  return (
    <RecordForm
      title="It arrived"
      description={`${r.title}. ${r.requesterName} gets a message`}
      submitLabel="Save"
      initial={{ arrivedOn: localToday(), list: r.category === 'equipment', give: !!r.employee, items: [blank(r.title.slice(0, 90))] }}
      onClose={onClose}
      onSave={({ arrivedOn, list, give, items }) => onSave({ arrivedOn, items: list ? items : [], give: list && give })}
      sections={(form) => [{ fields: [
        { name: 'arrivedOn', label: 'Arrived on', type: 'date', required: true, wide: true, max: localToday() },
        { name: 'list', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.list} onChange={(e) => set({ list: e.target.checked })} /> Put it on the list of equipment</label> },
        form.list && { name: 'items', wide: true, render: (f, set) => <Items items={f.items} onChange={(items) => set({ items })} /> },
        form.list && r.employee && { name: 'give', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.give} onChange={(e) => set({ give: e.target.checked })} /> Give {form.items.length > 1 ? 'the first one' : 'it'} to {r.requesterName}</label> },
      ] }]}
    />
  );
}

const when = (r) => {
  if (r.status === 'pending') return `asked ${shortDate(r.createdAt)}`;
  if (r.buy.state === 'open') return `approved ${shortDate(r.approvedAt)}`;
  if (r.buy.state === 'ordered') return r.buy.expectedOn ? `arrives by ${formatDay(r.buy.expectedOn)}` : `ordered ${formatDay(r.buy.orderedOn)}`;
  return r.buy.state === 'arrived' ? formatDay(r.buy.arrivedOn) : r.buy.note;
};

// What people asked Operations to buy. The yes comes from Approvals, the payment from Accounts.
export default function BuyingPanel() {
  const { data, failed, busy, load, run } = useRecords(operationsAPI.buying);
  const [show, setShow] = useState('open');
  const [open, setOpen] = useState(null); // { what, request }
  if (failed) return <LoadError what="what has to be bought" onRetry={load} />;
  if (!data) return <PageLoading />;
  const close = () => setOpen(null);
  const { what, request } = open || {};
  const save = (call, message) => run(() => call(request._id), message);
  const count = (key) => data.filter(SHOW[key]).length;
  const today = localToday();
  return (
    <>
      {what === 'order' && <OrderForm request={request} onClose={close} onSave={(form) => save((id) => operationsAPI.order(id, form), 'Saved')} />}
      {what === 'arrive' && <ArriveForm request={request} onClose={close} onSave={(form) => save((id) => operationsAPI.arrive(id, form), 'Marked as arrived')} />}
      {what === 'drop' && <RecordForm title="Not buying this" description={`${request.title}. ${request.requesterName} gets your reason`} submitLabel="Save" initial={{ note: '' }} onClose={close} onSave={(form) => save((id) => operationsAPI.drop(id, form), 'Saved')} sections={[{ fields: [{ name: 'note', label: 'Why not', type: 'textarea', required: true, wide: true, maxLength: 300, placeholder: 'We have a spare one in the store' }] }]} />}
      <PageHeader title="Buying" description="What people asked Operations to buy, once it is approved" actions={<Link href="/dashboard/approvals?tab=mine&add=1" className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask to buy something</Link>} />
      <div className="space-y-4">
        <Segmented label="Which purchases" value={show} onChange={setShow} items={[['open', `To order (${count('open')})`], ['ordered', `On the way (${count('ordered')})`], ['pending', `Not approved yet (${count('pending')})`], ['closed', 'Finished']]} />
        <Card flush>
          <DataTable
            label="Purchases"
            rows={data.filter(SHOW[show])}
            empty={<Empty title={NOTHING[show]}>{show === 'open' && 'When somebody requests an expense, they can choose that Operations buys it.'}</Empty>}
            columns={[
              { label: 'What', cell: (r) => <span className="block min-w-0"><span className="block break-words font-medium">{r.title}</span><span className="block break-words text-[13px] text-ink-3">{[sentence(r.category), r.buy.from || r.vendor, r.note].filter(Boolean).join(', ')}</span></span> },
              { label: 'For', cell: (r) => r.requesterName },
              { label: 'Price', right: true, cell: (r) => <span className="whitespace-nowrap">{formatMoney(r.amount, r.currency)}</span> },
              { label: 'State', cell: (r) => { const late = r.status === 'approved' && r.buy.state === 'ordered' && r.buy.expectedOn && r.buy.expectedOn < today; const [text, tone] = r.status === 'pending' ? ['Waits for a yes', 'plain'] : late ? ['Late', 'bad'] : BUY_STATES[r.buy.state]; return <span className="block"><Badge tone={tone} dot>{text}</Badge><span className="mt-1 block text-[13px] text-ink-3">{when(r)}</span></span>; } },
            ]}
            actions={['open', 'ordered'].includes(show) ? (r) => (
              <>
                <button type="button" disabled={busy} onClick={() => setOpen({ what: show === 'open' ? 'order' : 'arrive', request: r })} className="btn-secondary btn-sm">{show === 'open' ? 'Ordered' : 'Arrived'}</button>
                <MoreMenu label={r.title} disabled={busy} items={[{ label: show === 'open' ? 'It is here already' : 'Change the order', onClick: () => setOpen({ what: show === 'open' ? 'arrive' : 'order', request: r }) }, { label: 'Not buying this', onClick: () => setOpen({ what: 'drop', request: r }) }]} />
              </>
            ) : undefined}
          />
        </Card>
        {count('closed') > 0 && show === 'closed' && <p className="text-[13px] text-ink-3">{plural(count('closed'), 'purchase')}. Accounts pays them under Expenses.</p>}
      </div>
    </>
  );
}
