'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { founderAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useMoney } from '../../hooks/useMoney';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { GOAL_STATES, moveQuarter, quarterLabel, withUnit } from '../../lib/founder';
import { hasFullAccess } from '../../lib/roles';
import { shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading } from '../ui';

function GoalForm({ goal, data, onClose, onSave }) {
  const quarters = [...new Set([goal.quarter, data.thisQuarter, moveQuarter(data.thisQuarter, 1)])].sort();
  const measureOf = (form) => data.measures.find((m) => m.key === form.measure);
  return (
    <RecordForm
      title={goal._id ? 'Edit goal' : 'New goal'}
      submitLabel={goal._id ? 'Save changes' : 'Add goal'}
      initial={{ title: '', why: '', measure: '', unit: '', start: '', target: '', ...goal, lead: goal.lead?._id || '' }}
      derive={(patch, form) => (patch.measure !== undefined && !form.title ? { title: data.measures.find((m) => m.key === patch.measure)?.label || '' } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const measure = measureOf(form);
        return [{ fields: [
          { name: 'measure', label: 'What is counted', wide: true, options: [['', 'Something else, we write it down ourselves'], ...data.measures.map((m) => [m.key, m.label])], hint: measure ? 'The ERP counts this by itself' : undefined },
          { name: 'title', label: 'Goal', wide: true, required: true, maxLength: 140 },
          !measure && { name: 'start', label: 'Where it is now', type: 'number', optional: true },
          { name: 'target', label: `Number to reach${measure ? ` (${measure.unit})` : ''}`, type: 'number', required: true, min: undefined },
          !measure && { name: 'unit', label: 'Counted in', optional: true, maxLength: 20, placeholder: 'reviews' },
          { name: 'quarter', label: 'Quarter', options: quarters.map((q) => [q, quarterLabel(q)]) },
          { name: 'lead', label: 'Who leads it', wide: true, options: [['', 'Nobody yet'], ...data.people.map((p) => [p._id, p.name])], hint: 'They get a message, and see this goal in their own menu' },
          { name: 'why', label: 'Why it matters', type: 'textarea', wide: true, optional: true, maxLength: 500 },
        ] }];
      }}
    />
  );
}

function Goal({ goal: g, time, money, edits, onNote, onEdit, onDelete }) {
  const [tone, text] = GOAL_STATES[g.state];
  const show = (n) => (g.unit === 'PKR' ? money.short(n, 'PKR') : withUnit(n, g.unit));
  const last = g.notes[g.notes.length - 1];
  return (
    <li className={`px-5 py-4 ${g.dropped ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="break-words font-medium">{g.title}</p>
          <p className="text-[13px] text-ink-3">{g.lead ? `Led by ${g.lead.name}` : 'Nobody leads it yet'}{g.why && `. ${g.why}`}</p>
        </div>
        <Badge tone={tone} dot>{text}</Badge>
      </div>
      {g.progress !== null && (
        <div className="relative mt-3 h-2 rounded bg-[#E7EBE9]" role="img" aria-label={`${g.progress}% of the way, ${time}% of the time is over`}>
          <div className={`h-full rounded ${g.state === 'behind' ? 'bg-[#D9A441]' : g.state === 'missed' ? 'bg-bad' : 'bg-brand'}`} style={{ width: `${g.progress}%` }} />
          {time > 0 && time < 100 && g.state !== 'met' && <span className="absolute -top-1 h-4 w-0.5 rounded bg-ink" style={{ left: `${time}%` }} title="Today" />}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-ink-2">Now <span className="font-medium text-ink">{g.value === null ? 'not known' : show(g.value)}</span>, goal {show(g.target)}</p>
        <div className="flex items-center gap-1">
          {!g.dropped && <button type="button" onClick={onNote} className="btn-secondary btn-sm">{g.counted ? 'Add a note' : 'Update'}</button>}
          {edits && <IconButton icon={Pencil} label={`Edit ${g.title}`} onClick={onEdit} />}
          {edits && <IconButton icon={Trash2} label={`Delete ${g.title}`} onClick={onDelete} />}
        </div>
      </div>
      {last && <p className="mt-1 break-words text-[13px] text-ink-3">{last.by?.name || 'Someone'}, {shortDate(last.day)}: {[last.value !== null && show(last.value), last.text].filter(Boolean).join('. ')}</p>}
    </li>
  );
}

export default function GoalsPanel() {
  const { user } = useAuth();
  const edits = hasFullAccess(user);
  const [quarter, setQuarter] = useState('');
  const { data, failed, load, run } = useRecords(() => founderAPI.goals(quarter));
  const [form, setForm] = useState(null);
  const [noting, setNoting] = useState(null);
  const confirm = useConfirm();
  const money = useMoney();
  useAddParam(() => setForm({}), edits && !!data);
  if (failed) return <LoadError what="the goals" onRetry={load} />;
  if (!data) return <PageLoading />;
  // `load` reads the quarter from the newest render, so it runs after this one.
  const go = (by) => { setQuarter(moveQuarter(data.quarter, by)); setTimeout(load, 0); };
  const save = async (values) => {
    const { title, why, measure, unit, start, target, quarter: q, lead } = values;
    const body = { title, why, measure, unit, target, quarter: q, lead, ...(!measure && { start }) };
    await (values._id ? founderAPI.updateGoal(values._id, body) : founderAPI.addGoal(body));
    toast.success(values._id ? 'Goal saved' : 'Goal added');
    load();
  };
  const remove = async (g) => {
    if (await confirm({ title: 'Delete this goal?', body: g.title })) run(() => founderAPI.deleteGoal(g._id), 'Goal deleted');
  };
  const add = <button type="button" onClick={() => setForm({ quarter: data.quarter < data.thisQuarter ? data.thisQuarter : data.quarter })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New goal</button>;
  return (
    <>
      {form && <GoalForm goal={{ quarter: data.thisQuarter, ...form }} data={data} onClose={() => setForm(null)} onSave={save} />}
      {noting && (
        <RecordForm
          title={noting.title}
          description="Where does it stand?"
          submitLabel="Save"
          initial={{ value: '', text: '' }}
          sections={[{ fields: [
            !noting.counted && { name: 'value', label: `Number now${noting.unit ? ` (${noting.unit})` : ''}`, type: 'number', wide: true, required: true, hint: `The goal is ${withUnit(noting.target, noting.unit)}` },
            { name: 'text', label: 'What happened', type: 'textarea', wide: true, optional: !noting.counted, required: noting.counted, maxLength: 500 },
          ] }]}
          onSave={async (values) => { await founderAPI.noteGoal(noting._id, values); toast.success('Saved'); load(); }}
          onClose={() => setNoting(null)}
        />
      )}
      <PageHeader title="Goals" description={edits ? 'A few things the whole company should reach. Three to five are enough' : 'The company goals you lead'} actions={edits && add} />
      <Card
        title={quarterLabel(data.quarter)}
        description={data.elapsed > 0 && data.elapsed < 100 ? `${data.elapsed}% of the time is over` : data.elapsed ? 'Finished' : 'Just starting'}
        action={<><IconButton icon={ChevronLeft} label="Earlier quarter" onClick={() => go(-1)} /><IconButton icon={ChevronRight} label="Later quarter" onClick={() => go(1)} /></>}
        flush
      >
        {data.goals.length ? (
          <ul className="divide-y divide-line">{data.goals.map((g) => <Goal key={g._id} goal={g} time={data.elapsed} money={money} edits={edits} onNote={() => setNoting(g)} onEdit={() => setForm(g)} onDelete={() => remove(g)} />)}</ul>
        ) : (
          <Empty title="No goals for these months">{edits ? 'Choose something the ERP counts, such as clients won or income, or a number you write down yourselves.' : 'When you are asked to lead one, it is listed here.'}</Empty>
        )}
      </Card>
    </>
  );
}
