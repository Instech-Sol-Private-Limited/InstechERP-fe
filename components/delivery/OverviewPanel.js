'use client';

import Link from 'next/link';
import { deliveryAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import AttentionList from '../AttentionList';
import WaitingStrip from '../WaitingStrip';
import { Card, Empty, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';
import { ProjectTable } from './ProjectsPanel';

export default function OverviewPanel() {
  const { data, failed, load } = useRecords(deliveryAPI.overview);
  if (failed) return <LoadError what="the projects overview" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { stats } = data;
  return (
    <>
      <PageHeader title="Projects overview" />
      <div className="space-y-6">
        <WaitingStrip />
        <AttentionList items={data.items} />
        <Stats>
          <Stat label="Projects in progress" value={stats.active} href="/delivery?tab=projects" note={stats.inSupport ? `${stats.inSupport} more delivered` : undefined} />
          <Stat label="Past their deadline" value={stats.late} tone={stats.late ? 'bad' : undefined} note={stats.atRisk ? `${stats.atRisk} marked as needing help` : stats.late === 0 ? 'All on track' : stats.late < stats.active ? 'The others are on track' : undefined} />
          <Stat label="Tasks to check" value={stats.toCheck} note="Handed in, waiting for you" />
          <Stat label="Overdue tasks" value={stats.overdue} tone={stats.overdue ? 'bad' : undefined} href="/delivery?tab=workload" />
        </Stats>
        <Card title="Next deadlines" action={<Link href="/delivery?tab=projects" className="link">All projects</Link>} flush>
          <ProjectTable rows={data.projects} empty={<Empty title="No projects in progress">Projects show up here once they are given to a project manager.</Empty>} />
        </Card>
      </div>
    </>
  );
}
