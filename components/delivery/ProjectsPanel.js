'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { deliveryAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { dayText, projectLink } from '../../lib/delivery';
import { canManageProjects } from '../../lib/roles';
import { STAGES, labelOf } from '../../lib/projects';
import { Badge, Blocks, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented, StatusBadge } from '../ui';
import ProjectView from './ProjectView';

export const ProjectTable = ({ rows, empty }) => (
  <DataTable
    label="Projects"
    rows={rows}
    empty={empty}
    columns={[
      { label: 'Project', cell: (p) => <span><Link href={projectLink(p._id)} className="font-medium hover:underline">{p.name}</Link><span className="block text-[13px] text-ink-3">{[p.clientName, labelOf(STAGES, p.deliveryStage)].filter(Boolean).join(', ')}</span></span> },
      { label: 'Progress', cell: (p) => <Blocks value={p.completionPercent} /> },
      { label: 'Next milestone', cell: (p) => (p.nextMilestone ? <span>{p.nextMilestone.title}<span className={`block text-[13px] ${p.nextMilestone.late ? 'text-bad' : 'text-ink-3'}`}>{dayText(p.nextMilestone.due)}{p.nextMilestone.late && ', overdue'}</span></span> : <span className="text-ink-3">{p.planned ? 'All reached' : p.delivered ? '—' : 'No plan yet'}</span>) },
      { label: 'Open tasks', right: true, cell: (p) => <span>{p.open}{p.overdue > 0 && <span className="block text-[13px] text-bad">{p.overdue} overdue</span>}</span> },
      { label: 'Deadline', cell: (p) => <span className={`whitespace-nowrap ${p.late ? 'text-bad' : ''}`}>{p.deadline ? dayText(p.deadline) : 'Not set'}</span> },
      { label: 'Health', cell: (p) => (p.status === 'active' ? <StatusBadge status={p.healthStatus} /> : <Badge>{p.status[0].toUpperCase() + p.status.slice(1)}</Badge>) },
    ]}
  />
);

const SHOW = [['active', 'In progress'], ['unplanned', 'No plan yet'], ['delivered', 'Delivered'], ['all', 'All']];
const FILTERS = { active: (p) => p.status === 'active' && !p.delivered, unplanned: (p) => p.status === 'active' && !p.delivered && !p.planned, delivered: (p) => p.delivered, all: () => true };

function List() {
  const { user } = useAuth();
  const params = useSearchParams();
  const { data, failed, load } = useRecords(deliveryAPI.projects);
  const [show, setShow] = useState(FILTERS[params.get('show')] ? params.get('show') : 'active');
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the projects" onRetry={load} />;
  if (!data) return <PageLoading />;
  const rows = data.filter((p) => FILTERS[show](p) && `${p.name} ${p.clientName || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <PageHeader title="Plans and tasks" description="Open a project to see its tasks, plan, brief, scope changes, client updates and launch" actions={canManageProjects(user) && <Link href="/dashboard/projects/new" className="btn-secondary">New project</Link>} />
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search projects or clients" />
          <div className="max-w-full overflow-x-auto"><Segmented label="Which projects" items={SHOW} value={show} onChange={setShow} /></div>
        </div>
        <ProjectTable rows={rows} empty={<Empty title={data.length ? 'No projects here' : 'No projects yet'}>{data.length ? undefined : 'An admin or the Operations Manager gives you projects. They show up here.'}</Empty>} />
      </Card>
    </>
  );
}

export default function ProjectsPanel() {
  const open = useSearchParams().get('open');
  return open ? <ProjectView key={open} id={open} /> : <List />;
}
