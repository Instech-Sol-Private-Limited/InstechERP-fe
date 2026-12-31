'use client';

import { useState } from 'react';
import Link from 'next/link';
import { deliveryAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { WORK } from '../../lib/designations';
import { dayText, hoursText, projectLink } from '../../lib/delivery';
import { plural } from '../../lib/people';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading, Person, StatusBadge } from '../ui';

// The figure that decides: how much of their time is given away, or how full their next two weeks are.
const over = (p) => p.load !== null && p.load <= 100 && p.share > 100;
const figure = (p) => (over(p) ? p.share : p.load);
const verdict = (p) => (p.load === null ? ['plain', 'Away'] : p.load > 100 ? ['bad', 'Too much work'] : over(p) ? ['bad', 'Assigned too much'] : p.load >= 70 ? ['good', 'Well planned'] : p.withoutEstimate ? ['plain', 'Estimates missing'] : ['info', 'Has room']);

function Row({ person: p, today }) {
  const [open, setOpen] = useState(false);
  const [tone, label] = verdict(p);
  const percent = figure(p);
  const notes = [p.overdue && `${p.overdue} overdue`, p.blocked && `${p.blocked} blocked`, p.withoutEstimate && `${p.withoutEstimate} without an estimate`, p.leaveDays && `${plural(p.leaveDays, 'day')} on leave`, p.load > 100 && p.share > 100 && `assigned for ${p.share}% of their time`].filter(Boolean);
  return (
    <li className="px-5 py-4">
      <div className="grid items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_9rem]">
        <Person name={p.name} detail={p.designation} />
        <div className="min-w-0">
          <p className="flex flex-wrap justify-between gap-x-4"><span><span className="text-[16px] font-semibold">{percent === null ? '—' : `${percent}%`}</span> <span className="text-ink-2">{percent === null ? 'on leave' : over(p) ? 'of their time assigned to projects' : 'of their time planned'}</span></span></p>
          <div className="mt-1.5 h-1.5 rounded-sm bg-ink/5" role="img" aria-label={`${percent ?? 0}%`}><div className={`h-full rounded-sm ${percent > 100 ? 'bg-bad' : 'bg-brand'}`} style={{ width: `${Math.min(percent || 0, 100)}%` }} /></div>
          <p className="mt-1.5 text-[13px] text-ink-3">{[`${hoursText(p.hours)} of work planned, ${hoursText(p.capacity)} at work`, plural(p.open, 'open task'), ...notes].join(', ')}</p>
        </div>
        <div className="flex items-center justify-between gap-2 md:flex-col md:items-end"><Badge tone={tone} dot>{label}</Badge>{p.tasks.length > 0 && <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="link text-[13px]">{open ? 'Hide tasks' : 'Show tasks'}</button>}</div>
      </div>
      {open && (
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
          {p.tasks.map((t) => <li key={t._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5"><div className="min-w-0"><Link href={projectLink(t.project._id)} className="break-words hover:underline">{t.title}</Link><p className="text-[13px] text-ink-3">{[t.project.name, t.due && `due ${dayText(t.due)}`, t.estimateHours && hoursText(t.estimateHours)].filter(Boolean).join(', ')}</p></div>{t.due && t.due < today && t.status !== 'review' ? <Badge tone="bad" dot>Overdue</Badge> : <StatusBadge status={t.blocked ? 'blocked' : t.status} />}</li>)}
        </ul>
      )}
    </li>
  );
}

export default function WorkloadPanel() {
  const { data, failed, load } = useRecords(deliveryAPI.workload);
  const [work, setWork] = useState('');
  if (failed) return <LoadError what="the workload" onRetry={load} />;
  if (!data) return <PageLoading />;
  const kinds = WORK.filter(([id]) => data.people.some((p) => p.work?.includes(id)));
  const people = data.people.filter((p) => !work || p.work?.includes(work)).sort((a, b) => (figure(b) ?? -1) - (figure(a) ?? -1));
  return (
    <>
      <PageHeader title="Workload" description={`Work that is planned from today until ${dayText(data.until)}, compared with the hours people are at work`} actions={<Link href="/dashboard/pm?tab=resources" className="btn-secondary">Assign people</Link>} />
      <Card flush>
        {kinds.length > 1 && <div className="border-b border-line p-4"><select aria-label="Kind of work" value={work} onChange={(e) => setWork(e.target.value)} className="input w-auto"><option value="">All kinds of work</option>{kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></div>}
        {people.length ? <ul className="divide-y divide-line">{people.map((p) => <Row key={p._id} person={p} today={data.from} />)}</ul> : <Empty title="Nobody here yet" action={<Link href="/dashboard/pm?tab=resources" className="btn-secondary">Assign people</Link>}>People show up once they are on a project or on a project manager’s team.</Empty>}
      </Card>
      <p className="mt-3 text-[13px] text-ink-3">Counts open tasks on every project that are due by then or have no date, minus the hours already logged on them. Leave is taken off.</p>
    </>
  );
}
