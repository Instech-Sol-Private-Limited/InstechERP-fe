'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Check, ExternalLink, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { projectManagerAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useAddParam, useTab } from '../../../hooks/useTab';
import { canManageProjects } from '../../../lib/roles';
import { errorText, localToday, plural, shortDate, toDateInput } from '../../../lib/people';
import { PLATFORMS, STAGES, isOverdue, labelOf } from '../../../lib/projects';
import { useConfirm } from '../../../components/Confirm';
import HealthBadge from '../../../components/HealthBadge';
import RecordForm from '../../../components/RecordForm';
import { BarList, Blocks, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Person, SearchInput, Stat, StatusBadge, Stats, Tabs } from '../../../components/ui';

const TABS = [['workspace', 'Projects'], ['resources', 'Assignments'], ['time', 'Time logs'], ['reports', 'Hours report']];
const idOf = (value) => value?._id || value || '';
const matches = (query, ...parts) => parts.join(' ').toLowerCase().includes(query.trim().toLowerCase());
const blankAssignment = () => ({ project: '', employee: '', roleTitle: '', allocationPercent: 100, status: 'active', startDate: localToday(), endDate: '', notes: '' });
const blankLog = () => ({ project: '', employee: '', date: localToday(), hours: '', taskTitle: '', taskDetails: '', blockers: '', deliverableLink: '', sprint: '', status: 'pending' });
const pick = (blank, row) => Object.fromEntries(Object.keys(blank).map((k) => [k, row[k] ?? '']));

function ProjectCards({ projects, linked, onLog }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p) => (
        <li key={p._id} className="card flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base">{<Link href={linked ? `/dashboard/projects/${p._id}` : `/delivery?tab=projects&open=${p._id}`} className="hover:underline">{p.name}</Link>}</h2>
              <p className="text-[13px] text-ink-3">{p.clientName || 'No client'}, {labelOf(PLATFORMS, p.platform)}</p>
            </div>
            <HealthBadge project={p} />
          </div>
          <Blocks value={p.completionPercent} className="mt-4" />
          <dl className="mt-4 space-y-1.5">
            {[
              ['Stage', labelOf(STAGES, p.deliveryStage || 'development')],
              ['Deadline', <span key="d" className={isOverdue(p) ? 'text-bad' : ''}>{p.deadline ? shortDate(p.deadline) : 'Not set'}{isOverdue(p) ? ', overdue' : ''}</span>],
              ['Hours logged', `${(p.operationalHours || 0).toFixed(1)} in ${plural(p.taskUpdateCount || 0, 'update')}`],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-ink-3">{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <div className="mt-auto pt-5"><button type="button" onClick={() => onLog(p._id)} className="btn-secondary btn-sm w-full">Log time</button></div>
        </li>
      ))}
    </ul>
  );
}

export default function TeamAndTimePage() {
  const { user } = useAuth();
  const isPM = user?.role === 'project_manager';
  const canApprove = canManageProjects(user);
  const confirm = useConfirm();
  const [tab, setTab] = useTab(TABS.map(([id]) => id), 'workspace');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(null); // { kind: 'assignment' | 'log', id, initial }
  useEffect(() => setQuery(''), [tab]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData((await projectManagerAPI.dashboard()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const hoursBy = useMemo(() => {
    const totals = (nameOf) => Object.entries((data?.logs || []).reduce((m, l) => ({ ...m, [nameOf(l)]: (m[nameOf(l)] || 0) + (Number(l.hours) || 0) }), {})).map(([label, value]) => ({ label, value }));
    return { project: totals((l) => l.project?.name || 'Deleted project'), person: totals((l) => l.employee?.employeeName || l.loggedBy?.name || 'Unassigned') };
  }, [data]);

  useAddParam(() => setForm({ kind: 'log', initial: blankLog() }), !!data);

  if (failed) return <LoadError what="your projects" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { stats } = data;
  const projects = data.projects.filter((p) => matches(query, p.name, p.clientName, p.platform));
  const assignments = data.assignments.filter((a) => matches(query, a.project?.name, a.employee?.employeeName, a.roleTitle));
  const logs = data.logs.filter((l) => (!status || l.status === status) && matches(query, l.project?.name, l.taskTitle, l.employee?.employeeName, l.taskDetails));
  const risks = (stats.overdueProjects || 0) + (stats.blockedProjects || 0);

  const run = async (call, message, fallback) => {
    try {
      await call();
      toast.success(message);
      load();
    } catch (err) {
      toast.error(errorText(err, fallback));
    }
  };
  const openAssignment = (a) => setForm({ kind: 'assignment', id: a?._id, initial: a ? { ...pick(blankAssignment(), a), project: idOf(a.project), employee: idOf(a.employee), startDate: toDateInput(a.startDate), endDate: toDateInput(a.endDate) } : blankAssignment() });
  const openLog = (l) => setForm({ kind: 'log', id: l?._id, initial: l?._id ? { ...pick(blankLog(), l), project: idOf(l.project), employee: idOf(l.employee), date: toDateInput(l.date) } : { ...blankLog(), ...l } });
  const save = async (values) => {
    const { kind, id } = form;
    if (kind === 'assignment') {
      const payload = { ...values, allocationPercent: Number(values.allocationPercent || 0) };
      await (id ? projectManagerAPI.updateAssignment(id, payload) : projectManagerAPI.createAssignment(payload));
      toast.success(id ? 'Assignment updated' : 'Person assigned');
    } else {
      const payload = { ...values, hours: Number(values.hours || 0), employee: values.employee || null };
      await (id ? projectManagerAPI.updateTimeLog(id, payload) : projectManagerAPI.createTimeLog(payload));
      toast.success(id ? 'Time log updated' : 'Time logged');
    }
    load();
  };
  const removeAssignment = async (a) => {
    if (await confirm({ title: `Remove ${a.employee?.employeeName || 'this person'} from ${a.project?.name || 'the project'}?`, body: 'Their logged time stays.', action: 'Remove' })) run(() => projectManagerAPI.deleteAssignment(a._id), 'Assignment removed', 'Could not remove the assignment');
  };
  const removeLog = async (l) => {
    if (await confirm({ title: 'Delete this time log?', body: `${l.taskTitle}, ${l.hours} h` })) run(() => projectManagerAPI.deleteTimeLog(l._id), 'Time log deleted', 'Could not delete the time log');
  };

  const reject = async (l) => {
    const reviewNote = await confirm({ title: 'Send these hours back?', body: `${l.taskTitle}, ${l.hours} h`, action: 'Send back', danger: false, input: { label: 'What is wrong', required: true } });
    if (reviewNote) run(() => projectManagerAPI.updateTimeLog(l._id, { status: 'rejected', reviewNote }), 'Sent back', 'Could not send it back');
  };
  const ready = logs.filter((l) => l.canApprove && ['submitted', 'pending'].includes(l.status));
  const approveAll = async () => {
    const hours = ready.reduce((s, l) => s + l.hours, 0);
    if (await confirm({ title: `Approve ${plural(ready.length, 'time log')}?`, body: `${hours.toFixed(1)} hours in total.`, action: 'Approve', danger: false })) run(() => projectManagerAPI.approveTimeLogs(ready.map((l) => l._id)), 'Hours approved', 'Could not approve the hours');
  };

  const projectOptions = [['', 'Choose a project'], ...data.projects.map((p) => [p._id, p.name])];
  const peopleOptions = (first) => [['', first], ...data.employees.filter((e) => e.status === 'active' || e._id === form?.initial.employee).map((e) => [e._id, e.designation ? `${e.employeeName}, ${e.designation}` : e.employeeName])];
  const sections = form?.kind === 'assignment'
    ? [{
        fields: [
          { name: 'project', label: 'Project', options: projectOptions, required: true, wide: true },
          { name: 'employee', label: 'Person', options: peopleOptions('Choose a person'), required: true, wide: true },
          { name: 'roleTitle', label: 'Role on the project', optional: true, hint: 'Their designation, unless you write something else' },
          { name: 'allocationPercent', label: 'Share of their time, %', type: 'number', max: 100 },
          { name: 'startDate', label: 'From', type: 'date' },
          { name: 'endDate', label: 'Until', type: 'date', optional: true },
          { name: 'status', label: 'Status', options: [['active', 'Active'], ['paused', 'Paused'], ['completed', 'Completed']] },
          { name: 'notes', label: 'Notes', type: 'textarea', wide: true, optional: true, placeholder: 'What they are responsible for' },
        ],
      }]
    : [
        {
          fields: [
            { name: 'taskTitle', label: 'What was done', required: true, wide: true, placeholder: 'Fixed the checkout page' },
            { name: 'project', label: 'Project', options: projectOptions, required: true },
            { name: 'employee', label: 'Who did it', options: peopleOptions('Nobody in particular') },
            { name: 'hours', label: 'Hours', type: 'number', required: true, step: 0.25, max: 24 },
            { name: 'date', label: 'Date', type: 'date', required: true },
          ],
        },
        {
          title: 'Details',
          fields: [
            { name: 'taskDetails', label: 'Report', type: 'textarea', wide: true, optional: true, placeholder: 'Finished work, test notes' },
            { name: 'blockers', label: 'Blockers', type: 'textarea', wide: true, optional: true, placeholder: 'What is holding the work up' },
            { name: 'deliverableLink', label: 'Link to the work', wide: true, optional: true, placeholder: 'https://' },
            { name: 'sprint', label: 'Sprint or week', optional: true },
            { name: 'status', label: 'Status', options: [['draft', 'Draft'], ['pending', 'Pending'], ['submitted', 'Submitted'], ...(canApprove ? [['approved', 'Approved'], ['rejected', 'Rejected']] : [])] },
          ],
        },
      ];
  // An approved log opened by a project manager keeps its status in the list.
  if (form?.kind === 'log' && !canApprove && ['approved', 'rejected'].includes(form.initial.status)) sections[1].fields.pop();

  const search = <SearchInput value={query} onChange={setQuery} placeholder={{ workspace: 'Search projects', resources: 'Search people or projects', time: 'Search tasks, people or projects' }[tab]} />;
  const logButton = <button type="button" onClick={() => openLog()} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Log time</button>;
  const assignButton = <button type="button" onClick={() => openAssignment()} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Assign person</button>;

  return (
    <>
      <PageHeader title={isPM ? TABS.find(([id]) => id === tab)[1].replace('Projects', 'My projects') : 'Team and time'} description="Who works on what, and the hours they log" actions={tab === 'resources' ? assignButton : logButton} />
      {form && <RecordForm title={form.kind === 'assignment' ? (form.id ? 'Edit assignment' : 'Assign person') : form.id ? 'Edit time log' : 'Log time'} submitLabel={form.id ? 'Save changes' : form.kind === 'assignment' ? 'Assign' : 'Save time log'} initial={form.initial} sections={sections} onSave={save} onClose={() => setForm(null)} />}
      <div className="space-y-6">
        <Stats>
          <Stat label="Active projects" value={stats.activeProjects || 0} note={`${stats.totalProjects || 0} in total`} />
          <Stat label="People assigned" value={stats.busyResources || 0} note={plural(stats.activeAssignments || 0, 'active assignment')} />
          <Stat label="Hours logged" value={(stats.totalHours || 0).toFixed(1)} note={`${stats.submittedLogs || 0} waiting, ${stats.approvedLogs || 0} approved`} />
          <Stat label="Projects to watch" value={risks} tone={risks ? 'bad' : undefined} note={`${stats.overdueProjects || 0} overdue, ${stats.blockedProjects || 0} at risk or blocked`} />
        </Stats>
        <Tabs items={TABS} value={tab} onChange={setTab} label="Team and time" className={isPM ? 'lg:hidden' : ''} />

        {tab === 'workspace' && (
          <>
            {data.projects.length > 3 && search}
            {projects.length ? <ProjectCards projects={projects} linked={!isPM} onLog={(project) => openLog({ project })} /> : <Card flush>{query ? <Empty title="No projects match" /> : <Empty title="No projects yet">{isPM ? 'An admin assigns projects to you. They show up here.' : 'Create one under Projects first.'}</Empty>}</Card>}
          </>
        )}

        {tab === 'resources' && (
          <Card flush>
            <div className="border-b border-line p-4">{search}</div>
            <DataTable
              label="Assignments"
              rows={assignments}
              columns={[
                { label: 'Person', cell: (a) => <Person name={a.employee?.employeeName || 'Former employee'} detail={a.roleTitle} /> },
                { label: 'Project', cell: (a) => a.project?.name || '—' },
                { label: 'Share of time', cell: (a) => <Blocks value={a.allocationPercent} label="Share of time" /> },
                { label: 'Dates', cell: (a) => <span className="whitespace-nowrap">{shortDate(a.startDate)}{a.endDate && <span className="block text-[13px] text-ink-3">until {shortDate(a.endDate)}</span>}</span> },
                { label: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
              ]}
              actions={(a) => (
                <>
                  <IconButton icon={Pencil} label="Edit assignment" onClick={() => openAssignment(a)} />
                  <IconButton icon={Trash2} label="Remove assignment" onClick={() => removeAssignment(a)} />
                </>
              )}
              empty={query ? <Empty title="Nobody matches" /> : <Empty title="Nobody assigned yet" action={assignButton}>Assign people so everyone can see who works on what.</Empty>}
            />
          </Card>
        )}

        {tab === 'time' && (
          <Card flush>
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              {search}
              <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto">
                <option value="">Any status</option>
                {['draft', 'pending', 'submitted', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
              </select>
              {ready.length > 0 && <button type="button" onClick={approveAll} className="btn-secondary ml-auto">Approve {ready.length === 1 ? 'it' : `all ${ready.length}`}</button>}
            </div>
            <DataTable
              label="Time logs"
              rows={logs}
              columns={[
                {
                  label: 'Task',
                  cell: (l) => (
                    <span className="block min-w-0 max-w-md">
                      <span className="block break-words font-medium">{l.taskTitle}</span>
                      {l.blockers ? <span className="block text-[13px] text-warn">Blocked by: {l.blockers}</span> : l.taskDetails && <span className="block text-[13px] text-ink-3 md:line-clamp-1">{l.taskDetails}</span>}
                      {l.deliverableLink && <a href={l.deliverableLink} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1 text-[13px]">Open link <ExternalLink size={14} strokeWidth={1.5} /></a>}
                    </span>
                  ),
                },
                { label: 'Project', cell: (l) => <span>{l.project?.name || '—'}<span className="block text-[13px] text-ink-3">{l.employee?.employeeName || l.loggedBy?.name}</span></span> },
                { label: 'Date', cell: (l) => <span className="whitespace-nowrap">{shortDate(l.date)}</span> },
                { label: 'Hours', right: true, cell: (l) => Number(l.hours || 0).toFixed(2) },
                { label: 'Status', cell: (l) => <StatusBadge status={l.status} /> },
              ]}
              actions={(l) => (
                <>
                  {l.canApprove && <IconButton icon={Check} label={`Approve ${l.taskTitle}`} className="text-brand" onClick={() => run(() => projectManagerAPI.updateTimeLog(l._id, { status: 'approved' }), 'Time log approved', 'Could not approve the time log')} />}
                  {l.canApprove && ['submitted', 'pending'].includes(l.status) && <IconButton icon={Undo2} label={`Send back ${l.taskTitle}`} onClick={() => reject(l)} />}
                  <IconButton icon={Pencil} label={`Edit ${l.taskTitle}`} onClick={() => openLog(l)} />
                  <IconButton icon={Trash2} label={`Delete ${l.taskTitle}`} onClick={() => removeLog(l)} />
                </>
              )}
              empty={query || status ? <Empty title="No time logs match" /> : <Empty title="No time logged yet" action={logButton}>Log what was done and how long it took.</Empty>}
            />
          </Card>
        )}

        {tab === 'reports' && (
          <>
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card title="Hours by project"><BarList rows={hoursBy.project} format={(v) => `${v.toFixed(1)} h`} empty="No hours logged yet" /></Card>
              <Card title="Hours by person"><BarList rows={hoursBy.person} format={(v) => `${v.toFixed(1)} h`} empty="No hours logged yet" /></Card>
            </div>
            {data.logs.length >= 120 && <p className="text-[13px] text-ink-3">Counts the latest 120 time logs</p>}
          </>
        )}
      </div>
    </>
  );
}
