'use client';

import { useState } from 'react';
import Link from 'next/link';
import { deliveryAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { PAYMENT_STATES } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { MILESTONE_STATES, dayText, milestoneState, projectLink } from '../../lib/delivery';
import { runsProjects, worksInBd } from '../../lib/roles';
import { Badge, Blocks, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../ui';

const paymentsOf = (p) => [...p.milestones.flatMap((m) => m.payments || []), ...(p.otherPayments || [])];
const running = (p) => p.status === 'active' && !p.delivered;
const filters = (today) => ({
  active: running,
  pay: (p) => paymentsOf(p).some((s) => s.state === 'ready'),
  stuck: (p) => running(p) && p.milestones.some((m) => ['blocked', 'late'].includes(milestoneState(m, [], today))),
  delivered: (p) => p.delivered || p.status === 'completed',
  all: () => true,
});

const Payment = ({ s, project }) => (
  <span className="block whitespace-nowrap">
    <span className="font-medium text-ink">{formatMoney(s.amount, s.currency)}</span>
    {s.state === 'ready'
      ? <Link href={projectLink(project._id)} className="link block text-[13px]">Ask the client now</Link>
      : <span className={`block text-[13px] ${s.late && s.state === 'requested' ? 'text-bad' : 'text-ink-3'}`}>{PAYMENT_STATES[s.state][0]}{s.late && s.state === 'requested' && ', late'}</span>}
  </span>
);

function Milestones({ project, today, money }) {
  // Payments without a milestone, such as weeks of hours, are only listed until they are paid.
  const others = project.otherPayments || [];
  const paid = others.filter((s) => s.state === 'paid');
  const rows = [...project.milestones, ...others.filter((s) => s.state !== 'paid').map((s) => ({ _id: s._id, title: s.title, due: s.due, payments: [s], only: true }))];
  const received = paid.length > 0 && <p className={`px-5 text-[13px] text-ink-3 ${rows.length ? 'border-t border-line py-3' : 'pb-5'}`}>{rows.length ? 'Also paid: ' : 'No milestones yet. Paid so far: '}{formatMoney(Math.round(paid.reduce((t, s) => t + s.amount, 0) * 100) / 100, paid[0].currency)} in {paid.length === 1 ? '1 payment' : `${paid.length} payments`} without a milestone</p>;
  if (!rows.length) return received || <p className="px-5 pb-5 text-ink-3">No milestones yet.</p>;
  return (
    <>
      <DataTable
        label={`Milestones of ${project.name}`}
        rows={rows}
        columns={[
          { label: 'Milestone', cell: (m) => <span className="block md:max-w-xs"><span className="font-medium">{m.title}</span>{m.blocker && !m.doneOn && <span className="block text-[13px] text-bad">Held up: {m.blocker}</span>}</span> },
          { label: 'Work', cell: (m) => {
            if (m.only) return '—';
            const [label, tone] = MILESTONE_STATES[milestoneState(m, [], today)];
            return <Badge tone={tone} dot>{label}</Badge>;
          } },
          { label: 'Tasks done', right: true, cell: (m) => (m.percent === null || m.only ? '—' : `${m.percent}%`) },
          { label: 'Date', cell: (m) => <span className="whitespace-nowrap">{m.doneOn ? `Reached ${dayText(m.doneOn)}` : m.due ? dayText(m.due) : '—'}{!m.only && m.planned !== m.due && <span className="block text-[13px] text-ink-3">first {dayText(m.planned)}</span>}</span> },
          money && { label: 'Payment', right: true, cell: (m) => (m.payments.length ? m.payments.map((s) => <Payment key={s._id} s={s} project={project} />) : '—') },
        ].filter(Boolean)}
      />
      {received}
    </>
  );
}

// Every project's milestones on one page. Project managers see the dates, BD also sees which payment can be asked for.
export default function MilestonesPanel() {
  const { user } = useAuth();
  const { data, failed, load } = useRecords(deliveryAPI.milestones);
  const [show, setShow] = useState('active');
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the milestones" onRetry={load} />;
  if (!data) return <PageLoading />;
  const money = worksInBd(user);
  const tests = filters(data.today);
  const ready = data.projects.filter(tests.pay).length;
  const items = [['active', 'In progress'], money && ['pay', ready ? `Ask for payment (${ready})` : 'Ask for payment'], ['stuck', 'Late or held up'], ['delivered', 'Delivered'], ['all', 'All']].filter(Boolean);
  const rows = data.projects
    .filter((p) => tests[show](p) && `${p.name} ${p.clientName || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => tests.pay(b) - tests.pay(a) || String(a.nextMilestone?.due || '9').localeCompare(String(b.nextMilestone?.due || '9')));
  return (
    <>
      <PageHeader title="Milestone tracker" description={runsProjects(user) && !money ? 'All your projects at a glance. When you tick a milestone, BD is told to ask for its payment' : 'What each project has reached, and which payment you can ask for'} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects or clients" />
        <div className="max-w-full overflow-x-auto"><Segmented label="Which projects" items={items} value={show} onChange={setShow} /></div>
      </div>
      <div className="space-y-6">
        {rows.map((p) => (
          <Card
            key={p._id}
            title={<Link href={projectLink(p._id)} className="hover:underline">{p.name}</Link>}
            description={[p.clientName, p.projectManagers.map((m) => m.name).join(' and '), p.waitingFor.length > 0 && `Waiting for the client: ${p.waitingFor.join(', ')}`].filter(Boolean).join('. ')}
            action={<Blocks value={p.completionPercent} />}
            flush
          >
            <Milestones project={p} today={data.today} money={money} />
          </Card>
        ))}
        {!rows.length && <Card flush><Empty title={show === 'pay' ? 'No payment to ask for right now' : 'No projects here'} /></Card>}
      </div>
    </>
  );
}
