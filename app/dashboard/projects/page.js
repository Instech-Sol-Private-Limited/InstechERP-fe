'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Upload } from 'lucide-react';
import { projectsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useMoney } from '../../../hooks/useMoney';
import { canManageProjects, hasFullAccess } from '../../../lib/roles';
import { shortDate } from '../../../lib/people';
import { PLATFORMS, PROJECT_STATUSES, isOverdue, labelOf } from '../../../lib/projects';
import HealthBadge from '../../../components/HealthBadge';
import { Blocks, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Stat, Stats, Tabs } from '../../../components/ui';

export default function ProjectsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const canManage = canManageProjects(user);
  const [projects, setProjects] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [rate, setRate] = useState(280);
  const money = useMoney(rate);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await projectsAPI.list({ limit: 500, sort: '-updatedAt' });
      if (data.currencySettings?.usdToPkrRate) setRate(data.currencySettings.usdToPkrRate);
      setProjects(data.data || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const matching = useMemo(
    () => (projects || []).filter((p) => `${p.name} ${p.clientName || ''} ${p.platform} ${(p.tags || []).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())),
    [projects, query],
  );

  if (failed) return <LoadError what="projects" onRetry={load} />;
  if (!projects) return <PageLoading />;

  const shown = status === 'all' ? matching : matching.filter((p) => p.status === status);
  const sum = (key) => projects.reduce((s, p) => s + (Number(p[key]) || 0), 0);
  const add = canManage && <Link href="/dashboard/projects/new" className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New project</Link>;

  return (
    <>
      <PageHeader title="Projects" description="Delivery, deadlines and earnings for every client" actions={canManage && <><Link href={hasFullAccess(user) ? '/dashboard/projects/import' : '/data?import=projects'} className="btn-secondary"><Upload size={16} strokeWidth={1.5} /> Import</Link>{add}</>} />
      <div className="space-y-6">
        <Stats>
          <Stat label="Active" value={projects.filter((p) => p.status === 'active').length} note={`of ${projects.length} projects`} />
          <Stat label="Past deadline" value={projects.filter(isOverdue).length} tone={projects.some(isOverdue) ? 'bad' : undefined} note="Not delivered yet" />
          <Stat label="Hours logged" value={sum('operationalHours').toFixed(1)} note="From team time logs" />
          <Stat label="Net earned" value={money.show(sum('netEarnedUSD'), 'USD', { round: true })} note="After fees, all time" />
        </Stats>
        <Card flush>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <Tabs label="Project status" className="order-2 w-full lg:order-1 lg:w-auto" value={status} onChange={setStatus} items={[['all', 'All', matching.length], ...PROJECT_STATUSES.map(([id, text]) => [id, text, matching.filter((p) => p.status === id).length])]} />
            <SearchInput value={query} onChange={setQuery} placeholder="Search name, client or tag" className="order-1 lg:order-2" />
          </div>
          <div className="border-t border-line">
            <DataTable
              label="Projects"
              rows={shown}
              onOpen={(p) => router.push(`/dashboard/projects/${p._id}`)}
              columns={[
                { label: 'Project', cell: (p) => <span className="block min-w-0"><span className="block font-medium">{p.name}</span><span className="text-[13px] text-ink-3">{p.clientName || 'No client'}, {labelOf(PLATFORMS, p.platform)}</span></span> },
                { label: 'Health', cell: (p) => <HealthBadge project={p} /> },
                { label: 'Progress', cell: (p) => <Blocks value={p.completionPercent} /> },
                { label: 'Deadline', cell: (p) => <span className={`whitespace-nowrap ${isOverdue(p) ? 'font-medium text-bad' : ''}`}>{p.deadline ? shortDate(p.deadline) : 'Not set'}</span> },
                { label: 'Manager', wide: true, cell: (p) => (p.projectManagers || []).map((m) => m.name?.split(' ')[0]).join(', ') || '—' },
                { label: 'Value', right: true, cell: (p) => (p.type === 'fixed' ? p.fixedAmount : p.hourlyRate) == null ? <span className="text-ink-3">Not set</span> : <span className="font-medium text-ink">{money.show(p.type === 'fixed' ? p.fixedAmount : p.hourlyRate, p.currency || 'USD')}{p.type === 'hourly' && <span className="block text-[13px] font-normal text-ink-3">an hour</span>}</span> },
              ]}
              empty={projects.length ? <Empty title="No projects match" action={<button type="button" onClick={() => { setQuery(''); setStatus('all'); }} className="btn-secondary">Clear filters</button>}>Try another word or status.</Empty> : <Empty title="No projects yet" action={add}>Add a project to start tracking its payments, hours and team.</Empty>}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
