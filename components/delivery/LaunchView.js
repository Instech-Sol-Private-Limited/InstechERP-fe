'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { deliveryAPI } from '../../lib/api';
import { dayText } from '../../lib/delivery';
import { plural } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty } from '../ui';

function Checklist({ id, data, busy, run }) {
  const confirm = useConfirm();
  const [kind, setKind] = useState(data.starters.standard[0].key);
  const [adding, setAdding] = useState(false);
  const { checklist } = data.plan;
  const groups = [...new Set(checklist.map((c) => c.group))];
  const left = checklist.filter((c) => !c.doneOn && !c.skipped).length;
  const change = (c, values) => run(() => deliveryAPI.updateItem(id, 'checklist', c._id, values));
  const remove = async (c) => {
    if (await confirm({ title: 'Delete this check?', body: c.title })) run(() => deliveryAPI.deleteItem(id, 'checklist', c._id), 'Deleted');
  };
  if (!checklist.length) {
    return (
      <Card className="xl:col-span-2" flush>
        <Empty title="No launch checklist yet" action={<span className="flex flex-wrap justify-center gap-2"><select aria-label="Kind of project" value={kind} onChange={(e) => setKind(e.target.value)} className="input w-auto">{data.starters.standard.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select><button type="button" disabled={busy} onClick={() => run(() => deliveryAPI.startChecklist(id, kind), 'Checklist added')} className="btn-primary">Add the checklist</button></span>}>
          The things that are easy to forget on launch day. A project can only be delivered when they are ticked.
        </Empty>
      </Card>
    );
  }
  return (
    <Card className="xl:col-span-2" title="Launch checklist" description={left ? `${left} left` : 'All done'} action={<button type="button" onClick={() => setAdding(true)} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add a check</button>} flush>
      {adding && <RecordForm title="Add a check" initial={{ title: '', group: groups[0] }} onClose={() => setAdding(false)} onSave={(form) => run(() => deliveryAPI.addItem(id, 'checklist', form), 'Added')} sections={[{ fields: [{ name: 'title', label: 'What to check', required: true, wide: true, maxLength: 200 }, { name: 'group', label: 'When', options: groups.map((g) => [g, g]), wide: true }] }]} />}
      {groups.map((group) => (
        <section key={group}>
          <h3 className="border-t border-line bg-canvas px-5 py-2 text-[13px] font-normal text-ink-2">{group}</h3>
          <ul>
            {checklist.filter((c) => c.group === group).map((c) => (
              <li key={c._id} className="flex items-start gap-3 border-t border-line px-5 py-2.5">
                <input id={c._id} type="checkbox" className="mt-1 h-4 w-4 shrink-0" disabled={busy || c.skipped} checked={!!c.doneOn} onChange={(e) => change(c, { done: e.target.checked })} />
                <label htmlFor={c._id} className={`min-w-0 flex-1 break-words ${c.skipped ? 'text-ink-3 line-through' : ''}`}>{c.title}{c.doneOn && <span className="block text-[13px] text-ink-3">{[c.doneBy?.name, dayText(c.doneOn)].filter(Boolean).join(', ')}</span>}</label>
                {!c.doneOn && <button type="button" disabled={busy} aria-label={`${c.skipped ? 'Needed after all' : 'Not needed'}: ${c.title}`} onClick={() => change(c, { skipped: !c.skipped })} className="link shrink-0 text-[13px]">{c.skipped ? 'Needed after all' : 'Not needed'}</button>}
                {c.skipped && <button type="button" disabled={busy} aria-label={`Delete: ${c.title}`} onClick={() => remove(c)} className="shrink-0 text-[13px] text-ink-3 hover:text-ink">Delete</button>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}

function HandoverForm({ data, onClose, onSave }) {
  const { plan } = data;
  return (
    <RecordForm
      title="Delivery to the client"
      initial={{ acceptedOn: plan.acceptedOn || '', supportUntil: plan.supportUntil || '', rating: plan.rating || '', feedback: plan.feedback || '', lessons: plan.lessons || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { title: 'The client', fields: [
          { name: 'acceptedOn', label: 'Accepted on', type: 'date', optional: true, max: data.today },
          { name: 'supportUntil', label: 'Free support until', type: 'date', optional: true },
          { name: 'rating', label: 'Rating', options: [['', 'Not given'], ...[5, 4, 3, 2, 1].map((n) => [n, `${n} of 5`])] },
          { name: 'feedback', label: 'What they said', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        ] },
        { title: 'For us', fields: [{ name: 'lessons', label: 'What we do differently next time', type: 'textarea', wide: true, optional: true, maxLength: 2000 }] },
      ]}
    />
  );
}

export default function LaunchView({ id, data, busy, run }) {
  const [editing, setEditing] = useState(false);
  const { plan, tasks } = data;
  const open = tasks.filter((t) => t.status !== 'done').length;
  const checks = plan.checklist.filter((c) => !c.doneOn && !c.skipped).length;
  const ready = !open && !checks && plan.checklist.length > 0;
  const facts = [['Delivered', plan.deliveredOn && `${dayText(plan.deliveredOn)}${plan.deliveredLate ? ', after the deadline' : ''}`], ['Accepted by the client', plan.acceptedOn ? dayText(plan.acceptedOn) : 'Not yet'], ['Free support until', plan.supportUntil ? dayText(plan.supportUntil) : 'Not set'], ['Rating', plan.rating ? `${plan.rating} of 5` : 'Not given'], ['What they said', plan.feedback], ['What we do differently', plan.lessons]].filter(([, value]) => value);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-3">
      {editing && <HandoverForm data={data} onClose={() => setEditing(false)} onSave={(form) => run(() => deliveryAPI.saveHandover(id, form), 'Saved')} />}
      <Checklist id={id} data={data} busy={busy} run={run} />
      {plan.deliveredOn ? (
        <Card title="Delivery to the client" action={<button type="button" onClick={() => setEditing(true)} className="btn-secondary btn-sm">Edit</button>}>
          <dl className="space-y-3">{facts.map(([label, value]) => <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}</dl>
        </Card>
      ) : (
        <Card title="Deliver" action={ready && <Badge tone="good" dot>Ready</Badge>}>
          <p className="text-ink-2">{ready ? 'Every task is done and every check is ticked.' : `Still open: ${[open && plural(open, 'task'), plan.checklist.length ? checks && plural(checks, 'check') : 'the checklist'].filter(Boolean).join(' and ')}.`}</p>
          <button type="button" disabled={busy || !ready} onClick={() => run(() => deliveryAPI.update(id, { deliveryStage: 'delivered' }), 'Delivered. Now ask the client to accept it')} className="btn-primary mt-4">Mark as delivered</button>
        </Card>
      )}
    </div>
  );
}
