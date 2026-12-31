'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { boardAPI, projectTasksAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { dayText, daysBetween } from '../../lib/delivery';
import { plural } from '../../lib/people';
import { useConfirm } from '../Confirm';
import TaskForm from '../delivery/TaskForm';
import { Blocks, Card, Empty, LoadError, PageLoading, Segmented } from '../ui';
import Columns from './Columns';
import { FinishForm, SprintForm } from './SprintForms';
import SprintPlan from './SprintPlan';
import TaskPanel from './TaskPanel';
import { useMoves } from './useMoves';

// The chart is only loaded when somebody opens it.
const Burndown = dynamic(() => import('./Burndown'), { ssr: false, loading: () => <div className="h-[218px]" /> });

const EVERY = 12 * 1000; // how often the moves of others are fetched

const daysLeft = (sprint, today) => {
  const left = daysBetween(today, sprint.endOn);
  return left < 0 ? `ended ${plural(-left, 'day')} ago` : left === 0 ? 'ends today' : `${plural(left, 'day')} left`;
};

function SprintCard({ sprint: s, tasks, today, manages, onEdit, onFinish }) {
  const [chart, setChart] = useState(false);
  const done = tasks.filter((t) => t.status === 'done').length;
  return (
    <section className="card p-5" aria-label={s.name}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-[16px] font-semibold leading-6">{s.name} <span className="ml-1 text-[13px] font-medium text-ink-3">{dayText(s.startOn)} to {dayText(s.endOn)}, <span className={s.endOn < today ? 'text-bad' : ''}>{daysLeft(s, today)}</span></span></h2>
          {s.goal && <p className="mt-0.5 break-words text-ink-2">{s.goal}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="flex flex-wrap items-center gap-x-3 text-[13px] text-ink-2"><Blocks value={tasks.length ? Math.round((done / tasks.length) * 100) : 0} label="Sprint" />{done} of {tasks.length} done</span>
          <span className="flex items-center gap-1">
            <button type="button" aria-expanded={chart} onClick={() => setChart(!chart)} className="btn-quiet btn-sm">{chart ? 'Hide burndown' : 'Burndown'}</button>
            {manages && <button type="button" onClick={onEdit} className="btn-quiet btn-sm">Edit</button>}
            {manages && <button type="button" onClick={onFinish} className="btn-secondary btn-sm">Finish sprint</button>}
          </span>
        </div>
      </div>
      {chart && <div className="mt-4 border-t border-line pt-4"><Burndown sprint={s} tasks={tasks} today={today} /></div>}
    </section>
  );
}

export default function BoardPanel() {
  const { data, failed, busy, load, run } = useRecords(boardAPI.get);
  const confirm = useConfirm();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [person, setPerson] = useState('');
  const [group, setGroup] = useState('');
  const [picked, setPicked] = useState(null); // sprint or all
  const [form, setForm] = useState(null); // { task } | { sprint } | { finish }
  const manages = !!data?.manages;
  const { arrange, move, dialog } = useMoves({ run, manages });

  // Shows what others move, unless this person is holding a card or saving something.
  const holding = useRef(false);
  const still = useRef(false);
  still.current = busy || !!form;
  useEffect(() => {
    const look = () => document.visibilityState === 'visible' && !holding.current && !still.current && load(true);
    const timer = setInterval(look, EVERY);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [load]);

  if (failed) return <LoadError what="the scrum board" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { projects, today } = data;
  if (!projects.length) return <Card flush><Empty title="No projects yet">The board fills itself with the tasks of the projects you are on.</Empty></Card>;

  const go = (changes) => {
    const next = new URLSearchParams({ tab: 'board', ...Object.fromEntries(['project', 'view'].map((k) => [k, params.get(k)]).filter(([, v]) => v)), ...changes });
    [...next].forEach(([key, value]) => !value && next.delete(key));
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  const planning = params.get('view') === 'plan';
  const chosen = projects.find((p) => p._id === params.get('project')) || (projects.length === 1 || planning ? projects[0] : null);
  const all = arrange(data.tasks);
  const sprintOf = (t) => data.sprints.find((s) => s._id === t.sprint);
  const own = chosen ? all.filter((t) => t.project === chosen._id) : all;
  const sprints = chosen ? data.sprints.filter((s) => s.project === chosen._id) : data.sprints;
  const active = sprints.filter((s) => s.status === 'active');
  const scope = picked || (chosen ? 'sprint' : 'all');
  const inSprint = scope === 'sprint' && active.length > 0;
  const inScope = inSprint ? own.filter((t) => sprintOf(t)?.status === 'active') : own;
  const people = [...new Map(inScope.filter((t) => t.assignee).map((t) => [t.assignee._id, t.assignee]))].map(([, a]) => a).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  const mine = !manages && own.find((t) => t.mine)?.assignee?._id;
  // A person who has nothing here any more is no longer chosen.
  const who = person === 'none' || people.some((p) => p._id === person) ? person : '';
  const shown = inScope.filter((t) => !who || (who === 'none' ? !t.assignee : t.assignee?._id === who));
  const projectOf = (id) => projects.find((p) => p._id === id);

  const rows = group === 'person'
    ? [...people.filter((p) => !who || p._id === who).map((p) => ({ key: p._id, name: p.employeeName, person: p.employeeName, has: (t) => t.assignee?._id === p._id, changes: manages && { assignee: p._id, person: p } })), ...(!who || who === 'none' ? [{ key: 'none', name: 'Nobody yet', has: (t) => !t.assignee, changes: manages && { assignee: null, person: null } }] : [])]
    : group === 'project' && !chosen ? projects.filter((p) => shown.some((t) => t.project === p._id)).map((p) => ({ key: p._id, name: p.name, has: (t) => t.project === p._id })) : null;

  const closeForm = () => setForm(null);
  const saveTask = ({ project, ...values }) => run(() => (form.task._id ? projectTasksAPI.update(form.task._id, values) : projectTasksAPI.create({ ...values, project: project || chosen._id, sprint: form.task.sprint })), form.task._id ? 'Task saved' : 'Task added');
  const removeTask = async () => {
    if (!(await confirm({ title: 'Delete this task?', body: 'Hours that were logged on it stay on the project.' }))) return;
    if (await run(() => projectTasksAPI.delete(form.task._id), 'Task deleted')) closeForm();
  };
  const removeSprint = async () => {
    if (!(await confirm({ title: 'Delete this sprint?', body: 'Its tasks stay, and go back to the list.' }))) return;
    if (await run(() => boardAPI.deleteSprint(form.sprint._id), 'Sprint deleted')) closeForm();
  };
  const setLimit = async (status, label) => {
    const text = await confirm({ title: `How many cards should "${label}" hold?`, body: 'The board warns when there are more. Leave it empty for no limit.', action: 'Save', danger: false, input: { label: 'Cards' } });
    if (text !== null) run(() => boardAPI.setLimit({ project: chosen._id, status, limit: text === '' ? null : Number(text) }), 'Saved');
  };
  const sprintTasks = (s) => all.filter((t) => t.sprint === s._id);
  const newTaskSprint = chosen && inSprint ? active[0]._id : undefined;

  return (
    <>
      {dialog}
      {form?.task && (manages
        ? <TaskForm task={form.task} projects={form.task._id || chosen ? undefined : projects} dataOf={(id) => projectOf(form.task.project || id || chosen?._id) || { milestones: [], team: [] }} onClose={closeForm} onSave={saveTask} onDelete={removeTask} />
        : <TaskPanel task={form.task} project={projectOf(form.task.project)} today={today} onTake={() => move(form.task, { status: 'in_progress' })} onClose={closeForm} />)}
      {form?.sprint && <SprintForm sprint={form.sprint} project={chosen._id} sprints={sprints} today={today} run={run} onClose={closeForm} onDelete={removeSprint} />}
      {form?.finish && <FinishForm sprint={form.finish} tasks={sprintTasks(form.finish)} sprints={sprints} run={run} onClose={closeForm} />}

      <div className="space-y-5">
        <div className="toolbar">
          <Segmented label="View" items={[['', 'Board'], ['plan', manages ? 'Plan sprints' : 'Sprints']]} value={planning ? 'plan' : ''} onChange={(view) => go({ view, ...(chosen && { project: chosen._id }) })} />
          {projects.length > 1 && <select aria-label="Project" value={chosen?._id || ''} onChange={(e) => go({ project: e.target.value })} className="input w-auto max-w-[16rem]">{!planning && <option value="">All projects</option>}{projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>}
          {!planning && (
            <>
              {active.length > 0 && <select aria-label="Which tasks" value={scope} onChange={(e) => setPicked(e.target.value)} className="input w-auto"><option value="sprint">{chosen ? 'This sprint' : 'Running sprints'}</option><option value="all">All tasks</option></select>}
              <select aria-label="Person" value={who} onChange={(e) => setPerson(e.target.value)} className="input w-auto max-w-[14rem]"><option value="">Everyone</option>{mine && <option value={mine}>Only me</option>}{people.filter((p) => p._id !== mine).map((p) => <option key={p._id} value={p._id}>{p.employeeName}</option>)}<option value="none">Nobody yet</option></select>
              <select aria-label="Rows" value={group === 'project' && chosen ? '' : group} onChange={(e) => setGroup(e.target.value)} className="input w-auto"><option value="">All together</option><option value="person">A row per person</option>{!chosen && <option value="project">A row per project</option>}</select>
            </>
          )}
          {manages && <button type="button" onClick={() => setForm({ task: { sprint: newTaskSprint } })} className="btn-primary ml-auto max-sm:order-first max-sm:ml-0"><Plus size={16} strokeWidth={1.5} /> Add task</button>}
        </div>

        {planning ? (
          <SprintPlan
            key={chosen._id} project={chosen._id} tasks={own} sprints={sprints} today={today} manages={manages} busy={busy} run={run} onMove={move}
            onOpen={(task) => setForm({ task })} onEdit={(sprint) => setForm({ sprint })} onFinish={(finish) => setForm({ finish })} onDragging={(on) => { holding.current = on; }}
          />
        ) : (
          <>
            {chosen && active[0] && <SprintCard sprint={active[0]} tasks={sprintTasks(active[0])} today={today} manages={manages} onEdit={() => setForm({ sprint: active[0] })} onFinish={() => setForm({ finish: active[0] })} />}
            {!chosen && active.length > 0 && (
              <ul className="flex flex-wrap gap-2.5" aria-label="Running sprints">
                {active.map((s) => {
                  const rowsOf = sprintTasks(s);
                  return <li key={s._id}><button type="button" onClick={() => go({ project: s.project })} className="card px-3.5 py-2 text-left transition-colors hover:border-line-2"><span className="block font-medium">{projectOf(s.project).name}</span><span className="block text-[13px] text-ink-3">{s.name}, {rowsOf.filter((t) => t.status === 'done').length} of {rowsOf.length} done, <span className={s.endOn < today ? 'text-bad' : ''}>{daysLeft(s, today)}</span></span></button></li>;
                })}
              </ul>
            )}
            {!own.length && !manages ? <Card flush><Empty title="No tasks yet">Your project manager adds them. They show up here.</Empty></Card> : (
              <Columns
                tasks={shown} today={today} manages={manages} busy={busy} rows={rows}
                limits={chosen && !who ? chosen.limits : {}} onLimit={manages && chosen ? setLimit : undefined}
                projectName={chosen || group === 'project' ? undefined : (t) => projectOf(t.project).name}
                onMove={move} onOpen={(task) => setForm({ task })} onDragging={(on) => { holding.current = on; }}
                onAdd={manages && chosen ? (title) => run(() => projectTasksAPI.create({ title, project: chosen._id, sprint: newTaskSprint, assignee: who && who !== 'none' ? who : undefined })) : undefined}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
