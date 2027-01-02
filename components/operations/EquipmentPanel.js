'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { operationsAPI } from '../../lib/api';
import { EQUIPMENT_KINDS, EQUIPMENT_STATES, GONE, nameOf } from '../../lib/operations';
import { formatDay, localToday } from '../../lib/people';
import { useAddParam } from '../../hooks/useTab';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../Confirm';
import MoreMenu from '../MoreMenu';
import RecordForm from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../ui';

const State = ({ item }) => <Badge tone={EQUIPMENT_STATES[item.state][1]} dot>{item.state === 'gone' ? nameOf(GONE, item.goneWhy) : EQUIPMENT_STATES[item.state][0]}</Badge>;
const choose = (people) => [['', 'Nobody, it is spare'], ...people.map((p) => [p._id, [p.employeeName, p.department].filter(Boolean).join(', ')])];
const BLANK = { name: '', kind: 'laptop', tag: '', place: '', boughtOn: '', warrantyUntil: '', serviceOn: '', serviceMonths: '', note: '', employee: '' };

function ItemForm({ item, people, onClose, onSave }) {
  const now = Object.fromEntries(Object.keys(BLANK).map((key) => [key, item[key] || BLANK[key]]));
  return (
    <RecordForm
      title={item._id ? `Edit ${item.name}` : 'Add equipment'}
      submitLabel={item._id ? 'Save changes' : 'Add'}
      initial={now}
      onClose={onClose}
      onSave={(form) => onSave({ ...form, serviceMonths: Number(form.serviceMonths) || 0 })}
      sections={[
        { fields: [
          { name: 'name', label: 'What it is', required: true, wide: true, maxLength: 90, placeholder: 'Dell Latitude 5420' },
          { name: 'kind', label: 'Kind', options: EQUIPMENT_KINDS },
          { name: 'tag', label: 'Serial number or label', optional: true, maxLength: 90 },
          !item._id && { name: 'employee', label: 'Who has it', options: choose(people), wide: true },
          { name: 'boughtOn', label: 'Bought on', type: 'date', optional: true },
          { name: 'warrantyUntil', label: 'Warranty until', type: 'date', optional: true },
          { name: 'place', label: 'Where it is', optional: true, wide: true, maxLength: 90, placeholder: 'Store room, meeting room' },
        ] },
        { title: 'Regular service', about: 'For an air conditioner, a UPS or a car', more: true, fields: [
          { name: 'serviceOn', label: 'Next service', type: 'date', optional: true },
          { name: 'serviceMonths', label: 'Then every (months)', type: 'number', optional: true, min: 0, max: 60, step: 1 },
          { name: 'note', label: 'Note', type: 'textarea', optional: true, wide: true, maxLength: 300 },
        ] },
      ]}
    />
  );
}

// The small forms of one thing: what they ask, and where it goes.
const today = () => ({ name: 'day', label: 'On', type: 'date', required: true, wide: true, max: localToday() });
const STEPS = {
  give: { title: 'Give it to somebody', submit: 'Give', initial: () => ({ employee: '', givenOn: localToday(), note: '' }), fields: (people) => [{ name: 'employee', label: 'Who', required: true, wide: true, options: [['', 'Choose someone'], ...choose(people).slice(1)] }, { name: 'givenOn', label: 'Given on', type: 'date', required: true }, { name: 'note', label: 'Note', optional: true, maxLength: 300, placeholder: 'With charger and bag' }], done: 'Given' },
  repair: { title: 'Send it to repair', submit: 'Save', initial: () => ({ problem: '', where: '', sentOn: localToday() }), fields: () => [{ name: 'problem', label: 'What is wrong', required: true, wide: true, maxLength: 300 }, { name: 'where', label: 'Who repairs it', optional: true, maxLength: 120 }, { name: 'sentOn', label: 'Sent on', type: 'date', required: true, max: localToday() }], done: 'In repair' },
  repaired: { title: 'Back from repair', submit: 'Save', initial: () => ({ backOn: localToday(), result: '' }), fields: () => [{ name: 'backOn', label: 'Back on', type: 'date', required: true, wide: true, max: localToday() }, { name: 'result', label: 'What was done', optional: true, wide: true, maxLength: 300 }], done: 'Back from repair' },
  serviced: { title: 'Service is done', submit: 'Save', initial: () => ({ day: localToday() }), fields: () => [today()], done: 'Saved, the next date follows by itself' },
  gone: { title: 'Take it off the list', submit: 'Save', initial: (item) => ({ why: 'broken', day: localToday(), note: item.note || '' }), fields: () => [{ name: 'why', label: 'What happened', options: GONE }, { name: 'day', label: 'On', type: 'date', required: true, max: localToday() }, { name: 'note', label: 'Note', type: 'textarea', optional: true, wide: true, maxLength: 300 }], done: 'Taken off the list' },
};

function ItemView({ item, people, busy, run, onEdit, onClose }) {
  const confirm = useConfirm();
  const [step, setStep] = useState('');
  const form = STEPS[step];
  const act = (what, data, message) => run(() => operationsAPI.equipmentStep(item._id, what, data), message);
  const remove = async () => {
    if ((await confirm({ title: `Delete ${item.name}?`, body: 'Only for something entered by mistake.' })) && (await run(() => operationsAPI.deleteEquipment(item._id), 'Deleted'))) onClose();
  };
  const facts = [['Kind', nameOf(EQUIPMENT_KINDS, item.kind)], ['Serial number', item.tag], ['Where it is', item.place], ['Bought on', item.boughtOn && formatDay(item.boughtOn)], ['Warranty until', item.warrantyUntil && formatDay(item.warrantyUntil)], ['Next service', item.serviceOn && `${formatDay(item.serviceOn)}${item.serviceMonths ? `, then every ${item.serviceMonths} months` : ''}`], ['Gone since', item.goneOn && formatDay(item.goneOn)], ['Note', item.note]].filter(([, value]) => value);
  const gone = item.state === 'gone';
  return (
    <>
      <SidePanel
        label={item.name}
        title={<><h2 className="break-words text-lg font-semibold leading-7">{item.name}</h2><div className="mt-1"><State item={item} /></div></>}
        onClose={onClose}
        footer={gone ? <button type="button" disabled={busy} onClick={() => act('here', {}, 'Back on the list')} className="btn-secondary">It is here after all</button> : (
          <>
            <MoreMenu label={item.name} disabled={busy} up items={[{ label: 'Edit', onClick: onEdit }, item.state !== 'repair' && { label: 'Send to repair', onClick: () => setStep('repair') }, item.serviceOn && { label: 'Service is done', onClick: () => setStep('serviced') }, { label: 'Sold, broken or lost', onClick: () => setStep('gone') }, !item.history.length && { label: 'Delete', onClick: remove }]} />
            {item.holder && <button type="button" disabled={busy} onClick={() => act('back', {}, `${item.name} is back`)} className="btn-secondary">Take back</button>}
            {item.state === 'repair' && <button type="button" onClick={() => setStep('repaired')} className="btn-primary">Back from repair</button>}
            {item.state === 'spare' && <button type="button" onClick={() => setStep('give')} className="btn-primary">Give to somebody</button>}
          </>
        )}
      >
        <div className="space-y-6">
          {item.holder && <p className={`rounded-lg px-4 py-3 ${item.holder.status === 'active' ? 'bg-canvas' : 'bg-bad-tint text-bad'}`}>{item.holder.status === 'active' ? `${item.holder.employeeName} has it since ${formatDay(item.holder.since)}` : `${item.holder.employeeName} left the company and still has it`}</p>}
          <dl className="grid grid-cols-2 gap-4">{facts.map(([label, value]) => <div key={label} className={label === 'Note' ? 'col-span-2' : ''}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
          {item.history.length > 0 && <section><h3 className="mb-2 font-semibold">Who had it</h3><ul className="divide-y divide-line">{item.history.map((h) => <li key={h._id} className="py-2"><p>{h.name}</p><p className="text-[13px] text-ink-3">{[`${formatDay(h.givenOn)} to ${h.returnedOn ? formatDay(h.returnedOn) : 'now'}`, h.note].filter(Boolean).join(', ')}</p></li>)}</ul></section>}
          {item.repairs.length > 0 && <section><h3 className="mb-2 font-semibold">Repairs</h3><ul className="divide-y divide-line">{[...item.repairs].reverse().map((r) => <li key={r._id} className="py-2"><p className="break-words">{r.problem}</p><p className="break-words text-[13px] text-ink-3">{[r.where, `${formatDay(r.sentOn)} to ${r.backOn ? formatDay(r.backOn) : 'now'}`, r.result].filter(Boolean).join(', ')}</p></li>)}</ul></section>}
        </div>
      </SidePanel>
      {form && <RecordForm title={form.title} description={item.name} submitLabel={form.submit} initial={form.initial(item)} onClose={() => setStep('')} onSave={(values) => act(step, values, form.done)} sections={[{ fields: form.fields(people) }]} />}
    </>
  );
}

export default function EquipmentPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(operationsAPI.equipment);
  const [show, setShow] = useState('here');
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  useAddParam(() => setEditing({}), !!data);
  if (failed) return <LoadError what="the equipment" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { items, people } = data;
  const go = (more = '') => router.push(`${pathname}?tab=equipment${more}`, { scroll: false });
  const item = items.find((i) => i._id === params.get('open'));
  const fits = { here: (i) => i.state !== 'gone', spare: (i) => i.state === 'spare', repair: (i) => i.state === 'repair', gone: (i) => i.state === 'gone' };
  const count = (key) => items.filter(fits[key]).length;
  const rows = items.filter((i) => fits[show](i) && (!kind || i.kind === kind) && `${i.name} ${i.tag} ${i.place} ${i.holder?.employeeName || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const kinds = EQUIPMENT_KINDS.filter(([key]) => items.some((i) => i.kind === key));
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add equipment</button>;
  return (
    <>
      {item && <ItemView key={item._id} item={item} people={people} busy={busy} run={run} onEdit={() => setEditing(item)} onClose={() => go()} />}
      {editing && <ItemForm item={editing} people={people} onClose={() => setEditing(null)} onSave={({ employee, ...form }) => run(() => (editing._id ? operationsAPI.updateEquipment(editing._id, form) : operationsAPI.addEquipment({ ...form, employee })), editing._id ? 'Changes saved' : 'Added')} />}
      <PageHeader title="Equipment" description="What the company owns to work with, and who has it" actions={add} />
      <Card flush>
        <div className="filters border-b border-line p-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, number or person" />
          {kinds.length > 1 && <select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)} className="input w-auto max-w-full"><option value="">All kinds</option>{kinds.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}
          <div className="max-w-full overflow-x-auto"><Segmented label="Which equipment" value={show} onChange={setShow} items={[['here', `All (${count('here')})`], ['spare', `Spare (${count('spare')})`], ['repair', `In repair (${count('repair')})`], ['gone', 'Gone']]} /></div>
        </div>
        <DataTable
          label="Equipment"
          rows={rows}
          onOpen={(i) => go(`&open=${i._id}`)}
          empty={items.length ? <Empty title="Nothing fits here" /> : <Empty title="No equipment yet" action={add}>Add laptops, screens and phones one by one, or bring in a list with Import and export. What HR gave to people is added by itself.</Empty>}
          columns={[
            { label: 'What', cell: (i) => <span className="block min-w-0"><span className="block break-words font-medium">{i.name}</span><span className="block break-words text-[13px] text-ink-3">{[nameOf(EQUIPMENT_KINDS, i.kind), i.tag].filter(Boolean).join(', ')}</span></span> },
            { label: 'Who has it', cell: (i) => (i.holder ? <span className={i.holder.status === 'active' ? '' : 'font-medium text-bad'}>{i.holder.employeeName}{i.holder.status !== 'active' && ', has left'}</span> : i.place || '—') },
            { label: 'Warranty until', cell: (i) => (i.warrantyUntil ? <span className="whitespace-nowrap">{formatDay(i.warrantyUntil)}</span> : '—') },
            { label: 'State', cell: (i) => <State item={i} /> },
          ]}
        />
      </Card>
    </>
  );
}
