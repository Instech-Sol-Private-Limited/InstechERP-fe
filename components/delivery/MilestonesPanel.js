'use client';

import { useState } from 'react';
import Link from 'next/link';
import { deliveryAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { projectLink } from '../../lib/delivery';
import { Blocks, Card, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../ui';
import MilestoneTable, { FILTERS, SHOW, projectLine } from './MilestoneTable';

export default function MilestonesPanel() {
  const { data, failed, load } = useRecords(deliveryAPI.milestones);
  const [show, setShow] = useState('active');
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the milestones" onRetry={load} />;
  if (!data) return <PageLoading />;
  const rows = data.projects.filter((p) => FILTERS[show](p) && `${p.name} ${p.clientName || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <PageHeader title="Milestones" description="All projects at a glance. BD sees the same dates, and asks for a payment when you tick its milestone" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects or clients" />
        <div className="max-w-full overflow-x-auto"><Segmented label="Which projects" items={SHOW} value={show} onChange={setShow} /></div>
      </div>
      <div className="space-y-6">
        {rows.map((p) => (
          <Card key={p._id} title={<Link href={projectLink(p._id, 'plan')} className="hover:underline">{p.name}</Link>} description={projectLine(p)} action={<Blocks value={p.completionPercent} />} flush>
            {p.milestones.length ? <MilestoneTable project={p} /> : <p className="px-5 pb-5 text-ink-3">No milestones yet. <Link href={projectLink(p._id, 'plan')} className="link">Make the plan</Link></p>}
          </Card>
        ))}
        {!rows.length && <Card flush><Empty title="No projects here" /></Card>}
      </div>
    </>
  );
}
