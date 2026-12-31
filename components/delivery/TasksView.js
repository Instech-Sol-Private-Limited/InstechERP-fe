'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MoreHorizontal, Plus } from 'lucide-react';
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

// Moves a card without a mouse. The dragging below does the same.
function MoveMenu({ task, onMove }) {
  const box = useRef(null);
  const button = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const items = () => [...box.current.querySelectorAll('[data-to]')];
    items()[0]?.focus();
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = items();
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={box} data-still className={`absolute right-1.5 top-1.5 ${open ? 'z-20' : 'z-[1]'}`} onBlur={(e) => e.relatedTarget && !box.current.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={button} type="button" data-move aria-label={`Move ${task.title}`} title="Move to" aria-expanded={open} onClick={() => setOpen(!open)} className="btn-icon"><MoreHorizontal size={16} strokeWidth={1.75} /></button>
      {open && (
        <div className="menu absolute right-0 top-10 w-44 p-1.5">
          <p className="px-2.5 pb-1 pt-1.5 text-[13px] text-ink-3">Move to</p>
          <ul>
            {TASK_STATUSES.filter(([status]) => status !== task.status).map(([status, label]) => (
              <li key={status}><button type="button" data-to onClick={() => { setOpen(false); onMove(task, status); }} className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left font-medium transition-colors hover:bg-canvas"><span className={`h-2 w-2 rounded-[2px] ${DOTS[status]}`} aria-hidden="true" />{label}</button></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TaskCard({ task: t, today, busy, lifted, onGrab, onMove, onOpen, onAccept, onReturn }) {
  const late = isLate(t, today);
  return (
    <li data-task={t._id} onPointerDown={(e) => onGrab(e, t)} onDragStart={(e) => e.preventDefault()} className={`card relative select-none p-4 [@media(hover:hover)]:cursor-grab ${lifted ? 'pointer-events-none z-30 border-line-2 shadow-float' : 'transition-colors hover:border-line-2'}`}>
      <button type="button" onClick={onOpen} className="stretch block w-full cursor-[inherit] pr-8 break-words text-left font-medium">{t.title}</button>
      <MoveMenu task={t} onMove={onMove} />
      <p className="mt-0.5 text-[13px] text-ink-3">{t.work && `${labelOf(WORK, t.work)}, `}{t.assignee?.employeeName || (t.work ? 'nobody yet' : 'Nobody yet')}{t.due && <>, <span className={late ? 'text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span></>}</p>
      {(t.hours > 0 || t.estimateHours > 0) && <p className={`text-[13px] ${t.estimateHours && t.hours > t.estimateHours ? 'text-warn' : 'text-ink-3'}`}>{t.estimateHours ? `${hoursText(t.hours)} of ${hoursText(t.estimateHours)}` : hoursText(t.hours)}</p>}
      {t.blocked && <p className="mt-2 break-words rounded-lg bg-warn-tint px-3 py-2 text-[13px] text-warn">Waiting for: {t.blocked}</p>}
      {(t.kind !== 'task' || ['high', 'urgent'].includes(t.priority)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {t.kind !== 'task' && <Badge tone={t.kind === 'bug' ? 'bad' : 'info'}>{labelOf(TASK_KINDS, t.kind)}</Badge>}
          {['high', 'urgent'].includes(t.priority) && <Badge tone="warn">{labelOf(PRIORITIES, t.priority)}</Badge>}
        </div>
      )}
      {t.link && <a href={t.link} target="_blank" rel="noreferrer" data-still className="link relative z-[1] mt-2 inline-flex items-center gap-1 text-[13px]">Open the work <ExternalLink size={14} strokeWidth={1.5} /></a>}
      {t.status === 'review' && (
        <div data-still className="relative z-[1] mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={onAccept} className="btn-primary btn-sm">Accept</button>
          <button type="button" disabled={busy} onClick={onReturn} className="btn-secondary btn-sm">Send back</button>
        </div>
      )}
    </li>
  );
}

// Lets a mouse carry a card to another column. Fingers scroll the page, so phones use the menu on the card.
function useCarry(onDrop) {
  const [carry, setCarry] = useState(null); // { id, over }
  const stop = useRef(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => stop.current?.(), []);
  const grab = (e, task) => {
    if (e.button || e.pointerType === 'touch' || e.target.closest('[data-still]')) return;
    const card = e.currentTarget;
    const from = { x: e.clientX, y: e.clientY + window.scrollY };
    let over = null;
    let moving = false;
    const move = (ev) => {
      const x = ev.clientX - from.x;
      const y = ev.clientY + window.scrollY - from.y;
      if (!moving && Math.hypot(x, y) < 6) return;
      if (ev.clientY > window.innerHeight - 48) window.scrollBy(0, 14);
      else if (ev.clientY < 110) window.scrollBy(0, -14);
      const at = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-status]')?.dataset.status || null;
      if (!moving || at !== over) setCarry({ id: task._id, over: at });
      moving = true;
      over = at;
      card.style.transition = 'none';
      card.style.transform = `translate(${x}px, ${y}px) rotate(1.5deg) scale(1.02)`;
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', onKey);
      stop.current = null;
      card.style.transition = 'transform .18s cubic-bezier(.2,.7,.2,1)';
      card.style.transform = '';
      setTimeout(() => { card.style.transition = ''; }, 200);
      setCarry(null);
    };
    const up = () => {
      end();
      if (moving && over && over !== task.status) drop.current(task, over);
    };
    const onKey = (ev) => ev.key === 'Escape' && end();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', onKey);
    stop.current = end;
  };
  return [carry, grab];
}

const DOTS = { todo: 'bg-ink-3', in_progress: 'bg-info', review: 'bg-warn', done: 'bg-brand-bright' };
const SHOWN = 8;

export default function TasksView({ id, data, busy, run }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const [person, setPerson] = useState('');
  const [milestone, setMilestone] = useState('');
  const [allDone, setAllDone] = useState(false);
  const [moved, setMoved] = useState({}); // where a card was put, until the server agrees
  const { today, plan } = data;
  const tasks = data.tasks.map((t) => (moved[t._id] ? { ...t, status: moved[t._id] } : t));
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
    if (note) put(t, 'in_progress', () => projectTasksAPI.check(t._id, { ok: false, note }), 'Sent back');
  };
  // Shows the card in its new column at once, and puts it back when that did not work.
  const put = async (t, status, call, message) => {
    const settle = () => setMoved(({ [t._id]: _, ...rest }) => rest);
    setMoved((m) => ({ ...m, [t._id]: status }));
    requestAnimationFrame(() => document.querySelector(`[data-task="${t._id}"] [data-move]`)?.focus({ preventScroll: true }));
    await run(async () => {
      try {
        await call();
      } catch (err) {
        settle();
        throw err;
      }
    }, message);
    settle();
  };
  const accept = (t) => put(t, 'done', () => projectTasksAPI.check(t._id, { ok: true }), 'Task accepted');
  // A task that was handed in is accepted, or goes back with a note, however it is moved.
  const move = (t, status) => {
    if (t.status === 'review' && status === 'done') accept(t);
    else if (t.status === 'review' && status === 'in_progress') sendBack(t);
    else put(t, status, () => projectTasksAPI.update(t._id, { status }), `Moved to ${labelOf(TASK_STATUSES, status)}`);
  };
  const [carry, grab] = useCarry(move);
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
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 xl:gap-3">
            {TASK_STATUSES.map(([status, label]) => {
              const all = shown.filter((t) => t.status === status);
              const latest = status === 'done' ? [...all].sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))) : all;
              const rows = status === 'done' && !allDone ? latest.slice(0, SHOWN) : latest;
              const target = carry?.over === status && tasks.find((t) => t._id === carry.id)?.status !== status;
              return (
                <section key={status} data-status={status} aria-label={label} className={`min-w-0 rounded-xl p-2.5 transition-[background-color,box-shadow] duration-150 ${target ? 'bg-brand-tint shadow-[inset_0_0_0_2px_theme(colors.brand.bright)]' : 'bg-ink/[.035]'}`}>
                  <h2 className="mb-2.5 flex items-center gap-2 px-1.5 pt-1 font-semibold"><span className={`h-2.5 w-2.5 rounded-[3px] ${DOTS[status]}`} aria-hidden="true" />{label}<span className="ml-auto inline-flex h-6 min-w-[24px] items-center justify-center rounded-md bg-surface px-1.5 text-[13px] font-medium text-ink-2">{all.length}</span></h2>
                  {rows.length ? (
                    <ul className="space-y-2">
                      {rows.map((t) => <TaskCard key={t._id} task={t} today={today} busy={busy} lifted={carry?.id === t._id} onGrab={grab} onMove={move} onOpen={() => setEditing(t)} onAccept={() => accept(t)} onReturn={() => sendBack(t)} />)}
                    </ul>
                  ) : <p className="px-1.5 py-3 text-[13px] text-ink-3">Nothing here</p>}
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
