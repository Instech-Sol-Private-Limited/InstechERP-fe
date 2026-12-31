'use client';

import Link from 'next/link';
import { founderAPI } from '../../lib/api';
import { useMoney } from '../../hooks/useMoney';
import { useRecords } from '../../hooks/useRecords';
import { plural, shortDate } from '../../lib/people';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';

const STATE = { loss: ['bad', 'Costs more than it brings'], ahead: ['warn', 'Costs run ahead'], fine: ['good', 'Fine'], unknown: ['plain', 'Not known yet'] };

export default function ClientsPanel() {
  const { data, failed, load } = useRecords(founderAPI.clients);
  const money = useMoney();
  if (failed) return <LoadError what="clients and profit" onRetry={load} />;
  if (!data) return <PageLoading />;
  const pkr = (n) => money.show(n, 'PKR', { round: true });
  const top = data.clients[0];
  const poor = data.projects.filter((p) => ['loss', 'ahead'].includes(p.state)).length;
  return (
    <>
      <PageHeader title="Clients and profit" />
      <div className="space-y-6">
        <Stats>
          <Stat label="Income, last 12 months" value={pkr(data.income)} href="/dashboard/reports" note="After platform fees" />
          <Stat label="Biggest client" value={top?.income ? `${top.share}%` : 'Not known'} note={top?.income ? top.client : undefined} />
          <Stat label="One hour of work costs" value={data.hourCosts ? pkr(data.hourCosts) : 'Not known'} note={data.hourCosts ? 'With salaries, office and everything else' : 'Needs salaries and people on projects'} />
          <Stat label="Projects to look at" value={poor} tone={poor ? 'bad' : undefined} note={data.withoutHours ? `${plural(data.withoutHours, 'more has', 'more have')} no hours logged` : 'Because of what they cost'} />
        </Stats>
        <Card title="Clients" description="What each one paid in the last twelve months" flush>
          <DataTable
            label="Clients"
            rowKey={(c) => c.client}
            rows={data.clients}
            empty={<Empty title="No clients yet">They appear once a project has a client and a payment.</Empty>}
            columns={[
              { label: 'Client', cell: (c) => <><span className="font-medium">{c.client}</span><span className="block text-[13px] text-ink-3">{plural(c.projects, 'project')}{c.running > 0 && `, ${c.running} running`}</span></> },
              { label: 'Share of income', cell: (c) => <span className="flex items-center gap-3"><span className="h-1.5 w-28 rounded bg-[#E7EBE9]" aria-hidden="true"><span className="block h-full rounded bg-brand" style={{ width: `${c.share || 0}%` }} /></span>{c.share ?? 0}%</span> },
              { label: 'Paid', right: true, cell: (c) => pkr(c.income) },
              { label: 'Still to come', right: true, cell: (c) => (c.coming ? <>{pkr(c.coming)}{c.late > 0 && <span className="block text-[13px] text-bad">{money.short(c.late, 'PKR')} late</span>}</> : '—') },
              { label: 'Last paid', right: true, cell: (c) => shortDate(c.lastPaidOn) },
            ]}
          />
        </Card>
        <Card title="What projects bring and cost" description={`The cost is the logged hours at each person's salary${data.extra ? `, plus ${data.extra}% for everybody and everything else the company pays` : ''}`} flush>
          <DataTable
            label="Projects"
            rows={data.projects}
            empty={<Empty title="No projects yet" />}
            columns={[
              { label: 'Project', cell: (p) => <><Link href={`/dashboard/projects/${p._id}`} className="font-medium underline-offset-4 hover:underline">{p.project}</Link><span className="block text-[13px] text-ink-3">{p.client}</span></> },
              { label: 'Brings', right: true, cell: (p) => (p.price ? pkr(p.price) : '—') },
              { label: 'Costs so far', right: true, cell: (p) => (p.cost ? <>{pkr(p.cost)}<span className="block text-[13px] text-ink-3">{p.hours} h</span></> : '—') },
              { label: 'Spent of the price', right: true, cell: (p) => (p.used === null ? '—' : <>{p.used}%{p.status === 'active' && <span className="block text-[13px] text-ink-3">{p.done}% of the work is done</span>}</>) },
              { label: 'Left', right: true, cell: (p) => (p.left === null ? '—' : <span className={p.left < 0 ? 'text-bad' : ''}>{pkr(p.left)}</span>) },
              { label: 'State', cell: (p) => <Badge tone={STATE[p.state][0]} dot>{p.state === 'unknown' ? (!p.hours ? 'No hours logged' : !p.price ? 'No price' : 'No salary on record') : STATE[p.state][1]}</Badge> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
