'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { founderAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { addDays } from '../../lib/accounts';
import { RESULTS } from '../../lib/founder';
import { localToday, plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading } from '../ui';

const TONE = { good: 'good', mixed: 'warn', bad: 'bad' };
const NAMES = Object.fromEntries(RESULTS);

function DecisionForm({ decision: d, onClose, onSave }) {
  return (
    <RecordForm
      title={d._id ? 'Edit decision' : 'Write down a decision'}
      submitLabel="Save"
      initial={{ title: '', why: '', expected: '', decidedOn: localToday(), lookBackOn: d._id ? '' : addDays(localToday(), 90), shared: false, ...d, ...(d._id && { lookBackOn: d.lookBackOn || '' }) }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'title', label: 'What did you decide', wide: true, required: true, maxLength: 160 },
        { name: 'why', label: 'Why', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
        { name: 'expected', label: 'What do you expect to happen', type: 'textarea', wide: true, optional: true, maxLength: 1000, hint: 'Later you compare this with what really happened' },
        { name: 'decidedOn', label: 'Decided on', type: 'date', required: true, max: localToday() },
        { name: 'lookBackOn', label: 'Look back on', type: 'date', optional: true, min: form.decidedOn && addDays(form.decidedOn, 1), hint: 'It then shows up on your home page' },
        { name: 'shared', wide: true, render: (f, set) => <label className="flex items-start gap-2.5"><input type="checkbox" checked={f.shared} onChange={(e) => set({ shared: e.target.checked })} /> <span>Share it<span className="block text-[13px] text-ink-3">The Super Admin and the Operations Manager can then both read it. Otherwise only you can</span></span></label> },
      ] }]}
    />
  );
}

function Decision({ decision: d, due, onLook, onEdit, onDelete }) {
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 max-w-3xl flex-1 basis-72">
          <p className="break-words font-medium">{d.title}</p>
          <p className="text-[13px] text-ink-3">{[shortDate(d.decidedOn), !d.mine && d.by?.name, d.shared ? 'shared' : 'only you see this', !d.result && d.lookBackOn && !due && `look back on ${shortDate(d.lookBackOn)}`].filter(Boolean).join(', ')}</p>
        </div>
        <div className="flex items-center gap-1">
          {d.result && <Badge tone={TONE[d.result]} dot>{NAMES[d.result]}</Badge>}
          {d.mine && !d.result && <button type="button" onClick={onLook} className={due ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>Look back</button>}
          {d.mine && <IconButton icon={Pencil} label={`Edit ${d.title}`} onClick={onEdit} />}
          {d.mine && <IconButton icon={Trash2} label={`Delete ${d.title}`} onClick={onDelete} />}
        </div>
      </div>
      <dl className="mt-2 max-w-3xl space-y-1 text-ink-2">
        {[['Why', d.why], ['Expected', d.expected], ['Learned', d.learned]].filter(([, text]) => text).map(([label, text]) => <div key={label}><dt className="inline font-medium text-ink">{label}: </dt><dd className="inline whitespace-pre-wrap break-words">{text}</dd></div>)}
      </dl>
    </li>
  );
}

export default function DecisionsPanel() {
  const { data, failed, load, run } = useRecords(founderAPI.decisions);
  const [form, setForm] = useState(null);
  const [looking, setLooking] = useState(null);
  const confirm = useConfirm();
  useAddParam(() => setForm({}));
  if (failed) return <LoadError what="your decisions" onRetry={load} />;
  if (!data) return <PageLoading />;
  const isDue = (d) => d.mine && !d.result && d.lookBackOn && d.lookBackOn <= data.today;
  const closed = data.decisions.filter((d) => d.result);
  const groups = [
    ['Time to look back', 'What did you expect, and what happened?', data.decisions.filter(isDue)],
    ['Open', undefined, data.decisions.filter((d) => !d.result && !isDue(d))],
    ['Looked back', closed.length ? `${closed.filter((d) => d.result === 'good').length} of ${plural(closed.length, 'decision')} turned out well` : undefined, closed],
  ].filter(([, , rows]) => rows.length);
  const save = async (values) => {
    const { title, why, expected, decidedOn, lookBackOn, shared } = values;
    const body = { title, why, expected, decidedOn, lookBackOn, shared };
    await (values._id ? founderAPI.updateDecision(values._id, body) : founderAPI.addDecision(body));
    toast.success('Decision saved');
    load();
  };
  const remove = async (d) => {
    if (await confirm({ title: 'Delete this decision?', body: d.title })) run(() => founderAPI.deleteDecision(d._id), 'Decision deleted');
  };
  const add = <button type="button" onClick={() => setForm({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Write one down</button>;
  return (
    <>
      {form && <DecisionForm decision={form} onClose={() => setForm(null)} onSave={save} />}
      {looking && (
        <RecordForm
          title={looking.title}
          description={looking.expected ? `You expected: ${looking.expected}` : `Decided on ${shortDate(looking.decidedOn)}`}
          submitLabel="Save"
          initial={{ result: 'good', learned: looking.learned || '' }}
          sections={[{ fields: [
            { name: 'result', label: 'How did it turn out', wide: true, options: RESULTS },
            { name: 'learned', label: 'What happened, and what would you do again', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          ] }]}
          onSave={async (values) => { await founderAPI.updateDecision(looking._id, values); toast.success('Saved'); load(); }}
          onClose={() => setLooking(null)}
        />
      )}
      <PageHeader title="Decisions" description="Write down the big ones, and look back later to see which were right" actions={groups.length > 0 && add} />
      {groups.length ? (
        <div className="space-y-6">
          {groups.map(([title, description, rows]) => (
            <Card key={title} title={title} description={description} flush>
              <ul className="divide-y divide-line">{rows.map((d) => <Decision key={d._id} decision={d} due={isDue(d)} onLook={() => setLooking(d)} onEdit={() => setForm(d)} onDelete={() => remove(d)} />)}</ul>
            </Card>
          ))}
        </div>
      ) : (
        <Card flush><Empty title="No decisions yet" action={add}>Such as hiring somebody, raising your prices or ending work with a client.</Empty></Card>
      )}
    </>
  );
}
