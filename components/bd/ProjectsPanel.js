'use client';

import { useState } from 'react';
import Link from 'next/link';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import MilestoneTable, { FILTERS, SHOW, projectLine } from '../delivery/MilestoneTable';
import { Blocks, Card, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../ui';

const worth = (p) => (p.type === 'hourly' ? p.hourlyRate && `${formatMoney(p.hourlyRate, p.currency)} an hour` : p.fixedAmount && formatMoney(p.fixedAmount, p.currency));

export default function ProjectsPanel() {
  const { data, failed, busy, load, run } = useRecords(bdAPI.projects);
  const [show, setShow] = useState('active');
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the projects" onRetry={load} />;
  if (!data) return <PageLoading />;
  const rows = data.projects.filter((p) => FILTERS[show](p) && `${p.name} ${p.clientName || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const unnamed = data.manages && data.projects.filter((p) => !p.bd).length;
  return (
    <>
      <PageHeader title="Milestone tracker" description="Kept by the project managers. You see when the next payment can be asked for" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects or clients" />
        <div className="max-w-full overflow-x-auto"><Segmented label="Which projects" items={SHOW} value={show} onChange={setShow} /></div>
      </div>
      {unnamed > 0 && <p className="mb-6 text-ink-2">{unnamed === 1 ? '1 project does not say who won it.' : `${unnamed} projects do not say who won them.`} Choose the person, so they see the project and their incentive.</p>}
      <div className="space-y-6">
        {rows.map((p) => (
          <Card
            key={p._id}
            title={<Link href={`/bd?tab=payments&project=${p._id}`} className="hover:underline">{p.name}</Link>}
            description={[worth(p), projectLine(p)].filter(Boolean).join('. ')}
            action={(
              <>
                {data.manages && <select aria-label={`Who won ${p.name}`} className="input h-9 w-auto" disabled={busy} value={p.bd?._id || ''} onChange={(e) => run(() => bdAPI.setBd(p._id, e.target.value), 'Saved')}><option value="">Won by…</option>{[...data.people, ...(p.bd && !data.people.some((x) => x._id === p.bd._id) ? [p.bd] : [])].map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}</select>}
                <Blocks value={p.completionPercent} />
              </>
            )}
            flush
          >
            {p.milestones.length ? <MilestoneTable project={p} money /> : <p className="px-5 pb-5 text-ink-3">The project manager has not added milestones yet.</p>}
          </Card>
        ))}
        {!rows.length && <Card flush><Empty title="No projects here">Projects show up here once they are handed over.</Empty></Card>}
      </div>
    </>
  );
}
