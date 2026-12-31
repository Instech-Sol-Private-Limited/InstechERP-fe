'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { deliveryAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { dayText, firstDeadline, hoursText, isLate, projectLink } from '../../lib/delivery';
import { canManageProjects } from '../../lib/roles';
import { STAGES, healthOptions, labelOf } from '../../lib/projects';
import HealthBadge from '../HealthBadge';
import { Badge, Blocks, Card, LoadError, PageHeader, PageLoading, Stat, StatusBadge, Stats, Tabs } from '../ui';
import BriefView from './BriefView';
import { ProjectChanges } from './ChangesPanel';
import LaunchView from './LaunchView';
import OverviewView from './OverviewView';
import NoteForm from './NoteForm';
import NotesPanel from './NotesPanel';
import PlanView from './PlanView';
import ReviewCard from './ReviewCard';
import TasksView from './TasksView';
import TimelineForm from './TimelineForm';
import TimelineView from './TimelineView';
import UpdatesView from './UpdatesView';
import RecordDocuments from '../documents/RecordDocuments';

const NotesView = ({ id, load, sent }) => <NotesPanel key={sent} project={id} onChanged={load} />;
const DocumentsView = ({ id, data }) => <Card title="Documents" description="Contracts, requirements and files of this project"><RecordDocuments about="project" record={id} name={data.project.name} write /></Card>;
const VIEWS = { overview: OverviewView, tasks: TasksView, plan: PlanView, timeline: TimelineView, notes: NotesView, brief: BriefView, documents: DocumentsView, changes: ProjectChanges, updates: UpdatesView, launch: LaunchView };

export default function ProjectView({ id }) {
  const { user } = useAuth();
  const router = useRouter();
  const wanted = useSearchParams().get('view');
  const { data, failed, busy, load, run } = useRecords(() => deliveryAPI.project(id));
  const [form, setForm] = useState(null);
  const [sent, setSent] = useState(0);
  if (failed) return <LoadError what="this project" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { project, plan, tasks, today, money, can } = data;
  // Running the work belongs to the project manager. BD follows it.
  const allowed = can.run ? Object.keys(VIEWS) : ['overview', 'plan', 'timeline', 'notes', 'brief', 'documents', 'updates'];
  const view = allowed.includes(wanted) ? wanted : 'overview';
  const View = VIEWS[view];
  const open = tasks.filter((t) => t.status !== 'done');
  const late = open.filter((t) => isLate(t, today)).length;
  const estimate = tasks.reduce((s, t) => s + (t.estimateHours || 0), 0);
  const overdue = project.status === 'active' && !plan.deliveredOn && project.deadline && project.deadline < today;
  const waiting = data.changes.filter((c) => ['waiting', 'approved'].includes(c.status)).length;
  const first = firstDeadline(data);
  const choose = (key, label, options) => (
    <select aria-label={label} title={label} disabled={busy} value={project[key]} onChange={(e) => run(() => deliveryAPI.update(id, { [key]: e.target.value }), 'Saved')} className="input w-auto">
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  return (
    <>
      <PageHeader
        back={{ href: '/delivery?tab=projects', label: 'Projects' }}
        title={project.name}
        description={[project.clientName, project.projectManagers.map((m) => m.name).join(' and ')].filter(Boolean).join(', managed by ')}
        actions={
          <>
            {canManageProjects(user) && <Link href={`/dashboard/projects/${id}`} className="btn-quiet">Contract and payments</Link>}
            {project.status === 'active' && <button type="button" onClick={() => setForm('timeline')} className="btn-secondary">{project.deadline ? 'Change the timeline' : 'Set the deadline'}</button>}
            <button type="button" onClick={() => setForm('note')} className="btn-secondary">Send a note</button>
            <Link href={`/email?about=project&record=${id}`} className="btn-quiet">Write to the client</Link>
            {project.status !== 'active' && <StatusBadge status={project.status} />}
            {can.run ? <>{choose('deliveryStage', 'Stage', STAGES)}{choose('healthStatus', 'Health', healthOptions(overdue))}</> : <><Badge>{labelOf(STAGES, project.deliveryStage)}</Badge>{project.status === 'active' && <HealthBadge project={project} />}</>}
          </>
        }
      />
      {form === 'timeline' && <TimelineForm id={id} data={data} run={run} onClose={() => setForm(null)} />}
      {form === 'note' && <NoteForm from={data.writes} about={{ project: data.writes.projects[0] }} run={async (...args) => { const done = await run(...args); setSent((n) => n + 1); return done; }} onClose={() => setForm(null)} />}
      <div className="space-y-6">
        <ReviewCard id={id} data={data} busy={busy} run={run} />
        <Stats>
          <Stat label="Progress" value={<Blocks value={project.completionPercent} />} note={`${tasks.length - open.length} of ${tasks.length} tasks done`} />
          <Stat label="Deadline" value={project.deadline ? dayText(project.deadline) : 'Not set'} tone={overdue ? 'bad' : undefined} note={plan.deliveredOn ? `Delivered ${dayText(plan.deliveredOn)}` : overdue ? 'Overdue' : first !== project.deadline ? `First ${dayText(first)}` : undefined} />
          <Stat label="Open tasks" value={open.length} note={late ? `${late} overdue` : 'None overdue'} />
          {money
            ? <Stat label="Received" value={formatMoney(money.totalEarned || 0, money.currency)} note={money.type === 'hourly' ? `${formatMoney(money.hourlyRate || 0, money.currency)} an hour, ${hoursText(data.hours)} logged` : money.agreed ? `of ${formatMoney(money.agreed, money.currency)}` : 'No price yet'} />
            : <Stat label="Hours logged" value={hoursText(data.hours)} note={estimate ? `${hoursText(estimate)} estimated` : 'No estimates yet'} />}
        </Stats>
        <Tabs
          label="Project sections"
          value={view}
          onChange={(v) => router.push(projectLink(id, v), { scroll: false })}
          items={[['overview', 'Overview'], ['tasks', 'Tasks', open.length], ['plan', 'Plan'], ['timeline', 'Timeline'], ['notes', 'Requests', data.openNotes || undefined], ['brief', 'Brief'], ['documents', 'Documents'], ['changes', 'Scope changes', waiting || undefined], ['updates', 'Client updates'], ['launch', 'Launch']].filter(([key]) => allowed.includes(key))}
        />
        <View id={id} data={data} busy={busy} run={run} load={load} sent={sent} />
      </div>
    </>
  );
}
