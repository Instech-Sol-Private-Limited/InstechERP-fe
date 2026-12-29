'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { deliveryAPI, projectTasksAPI } from '../../lib/api';
import { WORK } from '../../lib/designations';
import { TASK_KINDS, TASK_STATUSES, dayText, hoursText, isLate } from '../../lib/delivery';
import { PRIORITIES, labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty } from '../ui';

const FIELDS = { title: '', details: '', kind: 'task', work: '', milestone: '', assignee: '', priority: 'medium', estimateHours: '', due: '', status: 'todo', blocked: '', link: '' };
const formOf = (t = {}) => ({ ...Object.fromEntries(Object.entries(FIELDS).map(([k, empty]) => [k, t[k] ?? empty])), assignee: t.assignee?._id || '' });

function TaskForm({ task, data, onClose, onSave, onDelete }) {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    deliveryAPI.people().then((res) => setPeople(res.data.data)).catch(() => {});
  }, []);
  const team = new Set(data.team.map((p) => p._id));
  const known = [...people.map((p) => ({ _id: p._id, name: p.employeeName, detail: p.designation, work: p.work || [] })), ...(task.assignee && !people.some((p) => p._id === task.assignee._id) ? [{ _id: task.assignee._id, name: task.assignee.employeeName, work: [] }] : [])];
  // People on the project come first, and among them whoever does this kind of work.
  const inOrder = (work) => [...known].sort((a, b) => team.has(b._id) - team.has(a._id) || (work ? b.work.includes(work) - a.work.includes(work) : 0));
  return (
    <RecordForm
      title={task._id ? 'Edit task' : 'Add task'}
      description={task._id && `${hoursText(task.hours)} logged`}
      submitLabel={task._id ? 'Save changes' : 'Add task'}
      initial={formOf(task)}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        {
          fields: [
            { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
            { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 4000, placeholder: 'What it should do, and when it is finished' },
            { name: 'work', label: 'Kind of work', wide: true, options: [['', 'Any'], ...WORK], hint: 'People whose designation does this come first below' },
            { name: 'assignee', label: 'Who does it', options: [['', 'Nobody yet'], ...inOrder(form.work).map((p) => [p._id, `${p.name}${p.detail ? `, ${p.detail}` : ''}${team.has(p._id) ? '' : ' (not on this project)'}`])] },
            { name: 'due', label: 'Due', type: 'date', optional: true },
            { name: 'estimateHours', label: 'Estimated hours', type: 'number', max: 1000, optional: true, hint: 'Ask whoever does it' },
            { name: 'priority', label: 'Priority', options: PRIORITIES },
            { name: 'milestone', label: 'Milestone', options: [['', 'None'], ...data.plan.milestones.map((m) => [m._id, m.title])] },
            { name: 'kind', label: 'Kind', options: TASK_KINDS, hint: 'A bug breaks what was agreed. Something new is a scope change.' },
          ],
        },
        task._id && {
          title: 'Where it stands',
          fields: [
            { name: 'status', label: 'Status', options: TASK_STATUSES },
            { name: 'link', label: 'Link to the work', optional: true, placeholder: 'https://' },
            { name: 'blocked', label: 'What it is waiting for', wide: true, optional: true, maxLength: 300, hint: 'Leave empty when nothing is in the way' },
            { name: 'delete', wide: true, render: () => <button type="button" onClick={onDelete} className="btn-quiet btn-sm text-bad">Delete this task</button> },
          ],
        },
      ].filter(Boolean)}
    />
  );
}

function TaskCard({ task: t, today, busy, onOpen, onAccept, onReturn }) {
  const late = isLate(t, today);
  return (
    <li className="card relative p-4 transition-colors hover:border-line-2">
      <button type="button" onClick={onOpen} className="stretch block w-full break-words text-left font-medium">{t.title}</button>
      <p className="mt-0.5 text-[13px] text-ink-3">{t.work && `${labelOf(WORK, t.work)}, `}{t.assignee?.employeeName || (t.work ? 'nobody yet' : 'Nobody yet')}{t.due && <>, <span className={late ? 'text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span></>}</p>
      {(t.hours > 0 || t.estimateHours > 0) && <p className={`text-[13px] ${t.estimateHours && t.hours > t.estimateHours ? 'text-warn' : 'text-ink-3'}`}>{t.estimateHours ? `${hoursText(t.hours)} of ${hoursText(t.estimateHours)}` : hoursText(t.hours)}</p>}
      {t.blocked && <p className="mt-2 break-words rounded-lg bg-warn-tint px-3 py-2 text-[13px] text-warn">Waiting for: {t.blocked}</p>}
      {(t.kind !== 'task' || ['high', 'urgent'].includes(t.priority)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {t.kind !== 'task' && <Badge tone={t.kind === 'bug' ? 'bad' : 'info'}>{labelOf(TASK_KINDS, t.kind)}</Badge>}
          {['high', 'urgent'].includes(t.priority) && <Badge tone="warn">{labelOf(PRIORITIES, t.priority)}</Badge>}
        </div>
      )}
      {t.link && <a href={t.link} target="_blank" rel="noreferrer" className="link relative z-[1] mt-2 inline-flex items-center gap-1 text-[13px]">Open the work <ExternalLink size={14} strokeWidth={1.5} /></a>}
      {t.status === 'review' && (
        <div className="relative z-[1] mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={onAccept} className="btn-primary btn-sm">Accept</button>
          <button type="button" disabled={busy} onClick={onReturn} className="btn-secondary btn-sm">Send back</button>
        </div>
      )}
    </li>
  );
}

const SHOWN = 8;

export default function TasksView({ id, data, busy, run }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const [person, setPerson] = useState('');
  const [milestone, setMilestone] = useState('');
  const [allDone, setAllDone] = useState(false);
  const { tasks, today, plan } = data;
  const people = [...new Map(tasks.filter((t) => t.assignee).map((t) => [t.assignee._id, t.assignee.employeeName]))];
  const shown = tasks.filter((t) => (!person || (person === 'none' ? !t.assignee : t.assignee?._id === person)) && (!milestone || t.milestone === milestone));

  const save = async (form) => {
    if (!(await run(() => (editing._id ? projectTasksAPI.update(editing._id, form) : projectTasksAPI.create({ ...form, project: id })), editing._id ? 'Task saved' : 'Task added'))) return false;
    return true;
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this task?', body: 'Hours that were logged on it stay on the project.' }))) return;
    if (await run(() => projectTasksAPI.delete(editing._id), 'Task deleted')) setEditing(null);
  };
  const sendBack = async (t) => {
    const note = await confirm({ title: 'Send it back?', body: `${t.assignee?.employeeName || 'Whoever does it'} sees your note next to the task.`, action: 'Send back', danger: false, input: { label: 'What has to change', required: true } });
    if (note) run(() => projectTasksAPI.check(t._id, { ok: false, note }), 'Sent back');
  };
  const add = <button type="button" onClick={() => setEditing({ milestone })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add task</button>;

  return (
    <>
      {editing && <TaskForm task={editing} data={data} onClose={() => setEditing(null)} onSave={save} onDelete={remove} />}
      {tasks.length ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <select aria-label="Person" value={person} onChange={(e) => setPerson(e.target.value)} className="input w-auto max-w-full"><option value="">Everyone</option>{people.map(([key, name]) => <option key={key} value={key}>{name}</option>)}<option value="none">Nobody yet</option></select>
            {plan.milestones.length > 0 && <select aria-label="Milestone" value={milestone} onChange={(e) => setMilestone(e.target.value)} className="input w-auto max-w-full"><option value="">All milestones</option>{plan.milestones.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}</select>}
            <div className="ml-auto">{add}</div>
          </div>
          <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-4 xl:gap-4">
            {TASK_STATUSES.map(([status, label]) => {
              const all = shown.filter((t) => t.status === status);
              const latest = status === 'done' ? [...all].sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))) : all;
              const rows = status === 'done' && !allDone ? latest.slice(0, SHOWN) : latest;
              return (
                <section key={status} aria-label={label} className="min-w-0">
                  <h2 className="mb-3 text-[13px] font-normal text-ink-2">{label} <span className="text-ink-3">{all.length}</span></h2>
                  {rows.length ? (
                    <ul className="space-y-3">
                      {rows.map((t) => <TaskCard key={t._id} task={t} today={today} busy={busy} onOpen={() => setEditing(t)} onAccept={() => run(() => projectTasksAPI.check(t._id, { ok: true }), 'Task accepted')} onReturn={() => sendBack(t)} />)}
                    </ul>
                  ) : <p className="rounded-xl border border-dashed border-line-2 px-4 py-3 text-[13px] text-ink-3">Nothing here</p>}
                  {all.length > rows.length && <button type="button" onClick={() => setAllDone(true)} className="btn-quiet btn-sm mt-2">Show all {all.length}</button>}
                </section>
              );
            })}
          </div>
        </>
      ) : <Card flush><Empty title="No tasks yet" action={add}>Add tasks one by one, or start with a ready plan under Plan. It brings the usual tasks with it.</Empty></Card>}
    </>
  );
}
