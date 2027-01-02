'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { changesAPI, deliveryAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { formatMoney } from '../../lib/currency';
import { CHANGE_LABELS, CHANGE_TONES, hoursText, projectLink } from '../../lib/delivery';
import { plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading, Segmented } from '../ui';

// `projects` is only needed when the form is not opened from a project.
export function ChangeForm({ change, projects, onClose, onSave }) {
  return (
    <RecordForm
      title={change._id ? 'Edit scope change' : 'New scope change'}
      description="The Operations Manager sets the price, then you ask the client"
      submitLabel={change.status === 'rejected' ? 'Ask again' : change._id ? 'Save changes' : 'Ask for approval'}
      initial={{ project: change.project || '', title: change.title || '', details: change.details || '', hours: change.hours ?? '', extraDays: change.extraDays ?? '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{
        fields: [
          projects && { name: 'project', label: 'Project', options: [['', 'Choose a project'], ...projects.map((p) => [p._id, p.name])], required: true, wide: true },
          { name: 'title', label: 'What the client wants', required: true, wide: true, maxLength: 200, placeholder: 'Online ordering for the menu' },
          { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 4000, placeholder: 'What changes, and why it was not in the brief' },
          { name: 'hours', label: 'Extra hours of work', type: 'number', required: true, max: 2000 },
          { name: 'extraDays', label: 'Extra days', type: 'number', step: 1, max: 365, optional: true, hint: 'How much later it will be ready' },
        ],
      }]}
    />
  );
}

function PriceForm({ change, onClose, onSave }) {
  return (
    <RecordForm
      title="Approve this change"
      description={`${change.title}, ${hoursText(change.hours)}`}
      submitLabel="Approve"
      initial={{ price: '', comment: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [{ name: 'price', label: `Price for the client (${change.currency})`, type: 'number', required: true, hint: 'Project managers do not see it in the ERP. Use 0 if it is free.' }, { name: 'comment', label: 'Note for the project manager', type: 'textarea', wide: true, optional: true, maxLength: 1000 }] }]}
    />
  );
}

function ChangeList({ changes, run, busy, onEdit, named }) {
  const confirm = useConfirm();
  const [pricing, setPricing] = useState(null);
  const reject = async (c) => {
    const comment = await confirm({ title: 'Do not approve this change?', body: c.title, action: 'Do not approve', input: { label: 'Why, or what should be different', required: true } });
    if (comment) run(() => changesAPI.decide(c._id, { approve: false, comment }), 'Sent back');
  };
  const answer = async (c, accepted) => {
    const body = accepted ? `It is added to the brief and becomes a task${c.extraDays ? `. The deadline and the open milestones move by ${plural(c.extraDays, 'day')}` : ''}.` : 'The scope stays as it is.';
    if (await confirm({ title: accepted ? 'Did the client say yes?' : 'Did the client say no?', body, action: accepted ? 'Yes, they agreed' : 'They said no', danger: false })) run(() => changesAPI.answer(c._id, accepted), accepted ? 'Added to the project' : 'Saved');
  };
  const remove = async (c) => {
    if (await confirm({ title: 'Delete this scope change?', body: c.title })) run(() => changesAPI.delete(c._id), 'Deleted');
  };
  return (
    <>
      {pricing && <PriceForm change={pricing} onClose={() => setPricing(null)} onSave={(form) => run(() => changesAPI.decide(pricing._id, { ...form, approve: true }), 'Approved')} />}
      <ul className="divide-y divide-line border-t border-line">
        {changes.map((c) => (
          <li key={c._id} className="px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="break-words font-medium">{c.title}</p>
                <p className="text-[13px] text-ink-3">{named && <><Link href={projectLink(c.project._id, 'changes')} className="link">{c.project.name}</Link>. </>}{hoursText(c.hours)}{c.extraDays > 0 && `, ${plural(c.extraDays, 'more day')}`}. {c.createdBy?.name}, {shortDate(c.createdAt)}</p>
              </div>
              <Badge tone={CHANGE_TONES[c.status]} dot>{CHANGE_LABELS[c.status]}</Badge>
            </div>
            {c.details && <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-ink-2">{c.details}</p>}
            {c.price !== undefined && c.price !== null && <p className="mt-2">Price: <span className="font-medium">{c.price ? formatMoney(c.price, c.currency) : 'Free'}</span></p>}
            {c.comment && <p className="mt-2 max-w-2xl break-words rounded-lg bg-ink/5 px-3 py-2 text-ink-2">{c.decidedBy?.name || 'Answer'}: {c.comment}</p>}
            {['waiting', 'rejected', 'approved'].includes(c.status) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {c.canDecide && <button type="button" disabled={busy} onClick={() => setPricing(c)} className="btn-primary btn-sm">Approve and set price</button>}
                {c.canDecide && <button type="button" disabled={busy} onClick={() => reject(c)} className="btn-secondary btn-sm">Do not approve</button>}
                {c.status === 'approved' && <button type="button" disabled={busy} onClick={() => answer(c, true)} className="btn-primary btn-sm">Client said yes</button>}
                {c.status === 'approved' && <button type="button" disabled={busy} onClick={() => answer(c, false)} className="btn-secondary btn-sm">Client said no</button>}
                {c.status !== 'approved' && <button type="button" onClick={() => onEdit(c)} className="btn-quiet btn-sm">{c.status === 'rejected' ? 'Change and ask again' : 'Edit'}</button>}
                {c.status !== 'approved' && <button type="button" disabled={busy} onClick={() => remove(c)} className="btn-quiet btn-sm">Delete</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

const save = (run, editing) => (form) => run(() => (editing._id ? changesAPI.update(editing._id, form) : changesAPI.create(form)), editing._id && editing.status !== 'rejected' ? 'Saved' : 'Sent for approval');

// Inside a project.
export function ProjectChanges({ id, data, busy, run }) {
  const [editing, setEditing] = useState(null);
  const add = <button type="button" onClick={() => setEditing({ project: id })} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> New scope change</button>;
  return (
    <Card title="Scope changes" description="Anything the client asks for that is not in the brief" action={data.changes.length > 0 && add} flush>
      {editing && <ChangeForm change={editing} onClose={() => setEditing(null)} onSave={save(run, editing)} />}
      {data.changes.length ? <ChangeList changes={data.changes} run={run} busy={busy} onEdit={setEditing} /> : <Empty title="No scope changes" action={add}>Write down extra wishes here before anyone starts on them, so they are approved and paid.</Empty>}
    </Card>
  );
}

const OPEN = ['waiting', 'approved', 'rejected'];

// Those of all projects.
export default function ChangesPanel() {
  const { data, failed, busy, load, run } = useRecords(changesAPI.list);
  const [show, setShow] = useState('open');
  const [editing, setEditing] = useState(null);
  const [projects, setProjects] = useState(null);
  const add = () => run(async () => {
    setProjects((await deliveryAPI.projects()).data.data.filter((p) => p.status === 'active'));
    setEditing({});
  });
  useAddParam(add, !!data);
  if (failed) return <LoadError what="the scope changes" onRetry={load} />;
  if (!data) return <PageLoading />;
  const open = data.changes.filter((c) => OPEN.includes(c.status));
  const rows = show === 'open' ? open : data.changes.filter((c) => !OPEN.includes(c.status));
  return (
    <>
      <PageHeader title="Scope changes" description="Asked by the project manager, priced by Operations, then answered by the client" actions={<button type="button" disabled={busy} onClick={add} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New scope change</button>} />
      {editing && <ChangeForm change={editing} projects={editing._id ? null : projects} onClose={() => setEditing(null)} onSave={save(run, editing)} />}
      <Card flush>
        <div className="p-4"><Segmented label="Which changes" value={show} onChange={setShow} items={[['open', `Open (${open.length})`], ['closed', `Answered (${data.changes.length - open.length})`]]} /></div>
        {rows.length ? <ChangeList changes={rows} run={run} busy={busy} onEdit={setEditing} named /> : <Empty title={show === 'open' ? 'No open scope changes' : 'Nothing answered yet'}>When a client wants more than the brief says, add it here.</Empty>}
      </Card>
    </>
  );
}
