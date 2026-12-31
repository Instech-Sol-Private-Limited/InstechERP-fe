'use client';

import { useEffect, useRef, useState } from 'react';
import { WITHOUT_CODE, opensArea } from '../../lib/designations';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { portalAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { TASK_KINDS, dayText, hoursText, isLate } from '../../lib/delivery';
import { STAGES, labelOf } from '../../lib/projects';
import { formatDay, plural, toDateInput } from '../../lib/people';
import { useConfirm } from '../Confirm';
import MoreMenu from '../MoreMenu';
import Brief, { isEmptyBrief } from '../delivery/Brief';
import { ProjectFiles } from './MyDocuments';
import RecordForm from '../RecordForm';
import { Badge, Blocks, Card, Empty, IconButton, LoadError, PageLoading, StatusBadge } from '../ui';

function TimeForm({ log, data, onClose, onSave }) {
  const tasks = data.tasks.filter((t) => t.status !== 'done' || t._id === log.task);
  const projects = [...data.projects, ...(log.project?._id && !data.projects.some((p) => p._id === log.project._id) ? [log.project] : [])];
  return (
    <RecordForm
      title={log._id ? 'Edit hours' : 'Log time'}
      description="Your project manager approves it"
      submitLabel="Save"
      initial={{ task: log.task || '', project: log.project?._id || '', taskTitle: log.taskTitle || '', date: log.date ? toDateInput(log.date) : data.today, hours: log.hours ?? '', taskDetails: log.taskDetails || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{
        fields: [
          { name: 'task', label: 'Task', wide: true, options: [['', 'Something else'], ...tasks.map((t) => [t._id, `${t.title}, ${t.project.name}`])] },
          !form.task && { name: 'project', label: 'Project', required: true, options: [['', 'Choose a project'], ...projects.map((p) => [p._id, p.name])] },
          !form.task && { name: 'taskTitle', label: 'What you did', required: true, maxLength: 160, placeholder: 'Call with the client' },
          { name: 'date', label: 'Day', type: 'date', required: true, max: data.today, min: log.date && toDateInput(log.date) < data.earliest ? toDateInput(log.date) : data.earliest },
          { name: 'hours', label: 'Hours', type: 'number', required: true, step: 0.25, min: 0.25, max: 24 },
          { name: 'taskDetails', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
        ],
      }]}
    />
  );
}

function Task({ task: t, today, busy, run, onTime, marked }) {
  const confirm = useConfirm();
  const { user } = useAuth();
  const [handing, setHanding] = useState(false);
  const [full, setFull] = useState(false);
  const late = isLate(t, today);
  const update = (values, message) => run(() => portalAPI.updateTask(t._id, values), message);
  const block = async () => {
    const blocked = await confirm({ title: 'What are you waiting for?', body: 'Your project manager sees it.', action: 'Save', danger: false, input: { label: 'Waiting for', required: true } });
    if (blocked) update({ blocked }, 'Your project manager can see it now');
  };
  const estimate = async () => {
    const text = await confirm({ title: 'How many hours will it take?', action: 'Save', danger: false, input: { label: 'Hours', required: true } });
    if (text) update({ estimateHours: Number(text.replace(',', '.')) }, 'Estimate saved');
  };
  return (
    <li id={`task-${t._id}`} className={`scroll-mt-24 px-5 py-4 transition-colors duration-700 ${marked ? 'bg-brand-tint' : ''}`}>
      {handing && (
        <RecordForm
          title="Hand in"
          description={t.title}
          submitLabel="Hand in"
          initial={{ link: t.link || '' }}
          onClose={() => setHanding(false)}
          onSave={(form) => update({ status: 'review', link: form.link }, 'Handed in')}
          sections={[{ fields: [{ name: 'link', label: 'Link to the work', wide: true, optional: true, placeholder: 'https://', hint: 'The page, the pull request or the design' }] }]}
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="break-words font-medium">{t.title}</p>
          <p className="text-[13px] text-ink-3"><Link href={`/portal?tab=work&project=${t.project._id}`} className="link">{t.project.name}</Link>{t.due && <>, <span className={late ? 'text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span></>}, {t.estimateHours ? `${hoursText(t.hours)} of ${hoursText(t.estimateHours)}` : `${hoursText(t.hours)} logged`}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">{t.kind !== 'task' && <Badge tone={t.kind === 'bug' ? 'bad' : 'info'}>{labelOf(TASK_KINDS, t.kind)}</Badge>}{t.priority === 'urgent' && t.status !== 'done' && <Badge tone="warn">Urgent</Badge>}<StatusBadge status={t.status} /></div>
      </div>
      {t.details && <p className={`mt-2 max-w-2xl whitespace-pre-line break-words text-ink-2 ${full ? '' : 'line-clamp-3'}`}>{t.details}</p>}
      {t.details && t.details.length > 200 && <button type="button" onClick={() => setFull((v) => !v)} className="link text-[13px]">{full ? 'Show less' : 'Show all'}</button>}
      {t.checkNote && t.status !== 'done' && <p className="mt-2 max-w-2xl break-words rounded-lg bg-warn-tint px-3 py-2 text-warn">Please change: {t.checkNote}</p>}
      {t.blocked && <p className="mt-2 max-w-2xl break-words rounded-lg bg-ink/5 px-3 py-2 text-ink-2">Waiting for: {t.blocked}</p>}
      {t.link && <a href={t.link} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1 text-[13px]">Open the work <ExternalLink size={14} strokeWidth={1.5} /></a>}
      {t.status !== 'done' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {t.status === 'todo' && <button type="button" disabled={busy} onClick={() => update({ status: 'in_progress' }, 'Started')} className="btn-primary btn-sm">Start</button>}
          {t.status === 'in_progress' && <button type="button" disabled={busy} onClick={() => setHanding(true)} className="btn-primary btn-sm">Hand in</button>}
          {t.status === 'review' && <button type="button" disabled={busy} onClick={() => update({ status: 'in_progress' }, 'Taken back')} className="btn-secondary btn-sm">Take back</button>}
          <button type="button" onClick={() => onTime({ task: t._id })} className="btn-secondary btn-sm">Log time</button>
          <MoreMenu
            label={t.title}
            disabled={busy}
            items={[
              t.status !== 'review' && (t.blocked ? { label: 'No longer waiting', onClick: () => update({ blocked: '' }, 'Good, carry on') } : { label: 'I am stuck', onClick: block }),
              !t.estimateHours && t.status !== 'review' && { label: 'Estimate hours', onClick: estimate },
              user?.role === 'developer' && user.access?.reviews === 'full' && !WITHOUT_CODE.includes(t.work) && t.status === 'in_progress' && { label: 'Ask for a code review', href: `/development?tab=reviews&task=${t._id}` },
              user?.role === 'developer' && opensArea(user, 'bugs') && t.kind === 'bug' && { label: 'Bug report', href: `/development?tab=bugs&open=${t._id}` },
            ]}
          />
        </div>
      )}
    </li>
  );
}

function ProjectPage({ id }) {
  const { data, failed, load } = useRecords(() => portalAPI.project(id));
  if (failed) return <LoadError what="this project" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { project: p, brief, milestones, materials } = data;
  const missing = materials.filter((m) => !m.doneOn);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/portal?tab=work" className="link">Back to my work</Link>
        <h2 className="mt-2 text-lg">{p.name}</h2>
        <p className="text-ink-3">{[labelOf(STAGES, p.deliveryStage), p.projectManagers.length && `managed by ${p.projectManagers.map((m) => m.name).join(' and ')}`, p.deadline ? `due ${formatDay(p.deadline)}` : 'no deadline'].filter(Boolean).join(', ')}</p>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card title="Brief" className="xl:col-span-2">{isEmptyBrief(brief) ? <p className="text-ink-3">Your project manager has not written it yet.</p> : <Brief brief={brief} />}</Card>
        <div className="space-y-6">
          <ProjectFiles id={id} />
          <Card title="Milestones">{milestones.length ? <ul className="space-y-2.5">{milestones.map((m) => <li key={m.title} className="flex items-baseline justify-between gap-4"><span className={m.doneOn ? 'text-ink-3' : ''}>{m.title}</span><span className="shrink-0 text-[13px] text-ink-3">{m.doneOn ? 'Reached' : dayText(m.due)}</span></li>)}</ul> : <p className="text-ink-3">None yet.</p>}</Card>
          {missing.length > 0 && <Card title="Still coming from the client"><ul className="space-y-2.5">{missing.map((m) => <li key={m.title} className="flex items-baseline justify-between gap-4"><span>{m.title}</span><span className="shrink-0 text-[13px] text-ink-3">{dayText(m.due)}</span></li>)}</ul></Card>}
        </div>
      </div>
    </div>
  );
}

function Work() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(portalAPI.work);
  const [logging, setLogging] = useState(null);
  useAddParam(() => setLogging({}), !!data);
  // The task that was picked on the home page is brought into view, and stands out for a moment.
  const wanted = useSearchParams().get('task');
  const [marked, setMarked] = useState(null);
  const ready = !!data?.tasks.some((t) => t._id === wanted);
  useEffect(() => {
    if (!ready) return undefined;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`task-${wanted}`)?.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    setMarked(wanted);
    const timer = setTimeout(() => setMarked(null), 2200);
    return () => clearTimeout(timer);
  }, [ready, wanted]);
  const places = useRef(new Map());
  if (failed) return <LoadError what="your work" onRetry={load} />;
  if (!data) return <PageLoading />;
  // What was sent back or is going on comes first, finished work last. A task then keeps its place, so nothing jumps away after Start.
  const order = { in_progress: 0, todo: 1, review: 2, done: 3 };
  const tasks = [...data.tasks].sort((a, b) => order[a.status] - order[b.status]);
  tasks.forEach((t) => places.current.has(t._id) || places.current.set(t._id, places.current.size));
  tasks.sort((a, b) => places.current.get(a._id) - places.current.get(b._id));
  const [done, open] = [tasks.filter((t) => t.status === 'done'), tasks.filter((t) => t.status !== 'done')];
  const row = (t) => <Task key={t._id} task={t} today={data.today} busy={busy} run={run} onTime={setLogging} marked={marked === t._id} />;
  const canLog = data.projects.length > 0 || tasks.some((t) => t.status !== 'done');
  const remove = async (l) => {
    if (await confirm({ title: 'Delete these hours?', body: `${l.taskTitle}, ${hoursText(l.hours)}` })) run(() => portalAPI.deleteTime(l._id), 'Deleted');
  };
  return (
    <div className="space-y-6">
      {logging && <TimeForm log={logging} data={data} onClose={() => setLogging(null)} onSave={(form) => run(() => (logging._id ? portalAPI.updateTime(logging._id, form) : portalAPI.createTime(form)), 'Hours saved')} />}
      <Card title="Project tasks" description="Hand a task in when it is ready. Your project manager checks it." flush>
        {tasks.length ? (
          <>
            {open.length > 0 ? <ul className="divide-y divide-line border-t border-line">{open.map(row)}</ul> : <p className="px-5 py-6 text-ink-2">Everything is done. New tasks show up here.</p>}
            {done.length > 0 && (
              <details open={done.some((t) => t._id === wanted) || undefined} className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-b-xl px-5 py-3.5 font-medium text-ink-2 transition-colors hover:bg-[#F8FAF9] hover:text-ink [&::-webkit-details-marker]:hidden"><ChevronDown size={16} strokeWidth={1.75} className="transition-transform group-open:rotate-180" aria-hidden="true" /> {plural(done.length, 'finished task')}</summary>
                <ul className="divide-y divide-line border-t border-line">{done.map(row)}</ul>
              </details>
            )}
          </>
        ) : <Empty title="No tasks for you right now">Your project manager gives you tasks. They show up here.</Empty>}
      </Card>
      {data.projects.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.projects.map((p) => (
            <li key={p._id} className="card relative p-5 transition-colors hover:border-line-2">
              <div className="flex items-start justify-between gap-3"><h2 className="text-base"><Link href={`/portal?tab=work&project=${p._id}`} className="stretch">{p.name}</Link></h2>{p.status !== 'active' && <StatusBadge status={p.status} />}</div>
              <p className="text-ink-2">{p.role ? `${p.role}, ${p.share}% of your time` : 'You have tasks here'}</p>
              <Blocks value={p.completionPercent} className="mt-4" />
              <p className="mt-3 text-[13px] text-ink-3">{labelOf(STAGES, p.deliveryStage)}, {p.deadline ? `due ${formatDay(p.deadline)}` : 'no deadline'}</p>
            </li>
          ))}
        </ul>
      )}
      <Card title="My hours" description={`${hoursText(data.hoursThisWeek)} this week`} action={canLog && <button type="button" onClick={() => setLogging({})} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Log time</button>} flush>
        {data.logs.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {data.logs.map((l) => (
              <li key={l._id} className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="break-words font-medium">{l.taskTitle}</p>
                  <p className="text-[13px] text-ink-3">{l.project?.name || 'Project'}, {formatDay(l.date)}, {hoursText(l.hours)}</p>
                  {l.taskDetails && <p className="mt-1 break-words text-ink-2">{l.taskDetails}</p>}
                  {l.status === 'rejected' && <p className="mt-1 break-words text-bad">{l.reviewNote || 'Not approved. Change it and save it again.'}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1"><StatusBadge status={l.status} />{l.status !== 'approved' && <><IconButton icon={Pencil} label={`Edit ${l.taskTitle}`} onClick={() => setLogging(l)} /><IconButton icon={Trash2} label={`Delete ${l.taskTitle}`} disabled={busy} onClick={() => remove(l)} /></>}</div>
              </li>
            ))}
          </ul>
        ) : <Empty title="No hours logged yet">Log your hours every day, so projects are planned with real numbers.</Empty>}
      </Card>
    </div>
  );
}

export default function MyWork() {
  const project = useSearchParams().get('project');
  return project ? <ProjectPage key={project} id={project} /> : <Work />;
}
