'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Sparkles } from 'lucide-react';
import { projectTasksAPI } from '../../lib/api';
import Columns from '../board/Columns';
import { useMoves } from '../board/useMoves';
import { useAi } from '../../hooks/useAi';
import TasksFromScope from '../ai/TasksFromScope';
import { useConfirm } from '../Confirm';
import { Card, Empty } from '../ui';
import TaskForm from './TaskForm';

// The board of one project. The scrum board (components/board) shows the same tasks, with sprints and for the whole team.
export default function TasksView({ id, data, busy, run }) {
  const confirm = useConfirm();
  const ai = useAi();
  const [splitting, setSplitting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [person, setPerson] = useState('');
  const [milestone, setMilestone] = useState('');
  const { arrange, move, dialog } = useMoves({ run, manages: true });
  const { today, plan } = data;
  const tasks = arrange(data.tasks);
  const people = [...new Map(tasks.filter((t) => t.assignee).map((t) => [t.assignee._id, t.assignee.employeeName]))];
  const shown = tasks.filter((t) => (!person || (person === 'none' ? !t.assignee : t.assignee?._id === person)) && (!milestone || t.milestone === milestone));

  const save = (form) => run(() => (editing._id ? projectTasksAPI.update(editing._id, form) : projectTasksAPI.create({ ...form, project: id })), editing._id ? 'Task saved' : 'Task added');
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this task?', body: 'Hours that were logged on it stay on the project.' }))) return;
    if (await run(() => projectTasksAPI.delete(editing._id), 'Task deleted')) setEditing(null);
  };
  const add = (
    <>
      {ai?.fill && <button type="button" onClick={() => setSplitting(true)} className="btn-quiet text-brand"><Sparkles size={15} strokeWidth={1.75} /> Tasks from the scope</button>}
      <button type="button" onClick={() => setEditing({ milestone })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add task</button>
    </>
  );

  return (
    <>
      <div className="contents">
        {dialog}
        {splitting && <TasksFromScope project={id} milestones={plan.milestones.filter((m) => !m.doneOn)} why={ai?.why} onDone={() => run(async () => {})} onClose={() => setSplitting(false)} />}
        {editing && <TaskForm task={editing} dataOf={() => ({ milestones: plan.milestones, team: data.team.map((p) => p._id) })} onClose={() => setEditing(null)} onSave={save} onDelete={remove} />}
      </div>
      {tasks.length ? (
        <>
          <div className="filters">
            <select aria-label="Person" value={person} onChange={(e) => setPerson(e.target.value)} className="input w-auto max-w-full"><option value="">Everyone</option>{people.map(([key, name]) => <option key={key} value={key}>{name}</option>)}<option value="none">Nobody yet</option></select>
            {plan.milestones.length > 0 && <select aria-label="Milestone" value={milestone} onChange={(e) => setMilestone(e.target.value)} className="input w-auto max-w-full"><option value="">All milestones</option>{plan.milestones.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}</select>}
            <div className="ml-auto flex flex-wrap items-center gap-2">{data.project.status === 'active' && <Link href={`/development?tab=board&project=${id}`} className="btn-quiet">Sprints</Link>}{add}</div>
          </div>
          <Columns tasks={shown} today={today} manages busy={busy} limits={plan.limits} onMove={move} onOpen={setEditing} />
        </>
      ) : <Card flush><Empty title="No tasks yet" action={add}>Add tasks one by one, or start with a ready plan under Plan. It brings the usual tasks with it.</Empty></Card>}
    </>
  );
}
