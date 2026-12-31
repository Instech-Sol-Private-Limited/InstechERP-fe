'use client';

import Link from 'next/link';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { handoverLink } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText, projectLink } from '../../lib/delivery';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading } from '../ui';

const STATES = { waiting: ['To review', 'info'], question: ['Question for BD', 'warn'], accepted: ['Accepted', 'good'] };

// From a client who said yes to a project manager who accepted the work.
export default function HandoversPanel() {
  const { data, failed, load } = useRecords(bdAPI.handovers);
  if (failed) return <LoadError what="the handovers" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      <PageHeader title="Handovers" description="Won clients on their way to the project manager" actions={<Link href="/dashboard/projects/new" className="btn-secondary">Hand over another project</Link>} />
      <div className="space-y-6">
        <Card title="To hand over" flush>
          <DataTable
            label="Clients to hand over"
            rows={data.leads}
            columns={[
              { label: 'Client', cell: (l) => <span className="block md:max-w-xs"><Link href={`/bd?tab=leads&open=${l._id}`} className="font-medium hover:underline">{l.clientName}</Link><span className="block text-[13px] text-ink-3">{l.title}</span></span> },
              { label: 'Won', cell: (l) => <span className="whitespace-nowrap">{dayText(l.closedOn)}<span className="block text-[13px] text-ink-3">{l.bd?.name || l.bdName}</span></span> },
              { label: 'Worth', right: true, cell: (l) => (l.value ? formatMoney(l.value, l.currency) : '—') },
              { label: 'Form', cell: (l) => (l.draftOn ? <Badge tone="info" dot>Saved {dayText(l.draftOn)}</Badge> : <span className="text-ink-3">Not started</span>) },
            ]}
            actions={(l) => <Link href={handoverLink(l._id)} className="btn-primary btn-sm">{l.draftOn ? 'Continue' : 'Hand over'}</Link>}
            empty={<Empty title="Nothing to hand over">When a client says yes, press &ldquo;Won&rdquo; on the lead. The client then waits here.</Empty>}
          />
        </Card>
        <Card title="Handed over" description="Open ones, and what was accepted in the last 30 days" flush>
          <DataTable
            label="Projects handed over"
            rows={data.sent}
            columns={[
              { label: 'Project', cell: (p) => <span className="block md:max-w-xs"><Link href={projectLink(p._id)} className="font-medium hover:underline">{p.name}</Link><span className="block text-[13px] text-ink-3">{[p.clientName, p.bd?.name].filter(Boolean).join(', ')}</span></span> },
              { label: 'Project manager', cell: (p) => (p.managers.length ? p.managers.join(' and ') : <Badge tone="warn" dot>Nobody yet</Badge>) },
              { label: 'Where it stands', cell: (p) => <span className="block md:max-w-sm"><Badge tone={STATES[p.state][1]} dot>{STATES[p.state][0]}</Badge>{(p.question || p.missing.length > 0) && <span className="mt-0.5 block text-[13px] text-ink-3">{p.question || `Still missing: ${p.missing.join(', ')}`}</span>}</span> },
              { label: 'Sent', cell: (p) => <span className="whitespace-nowrap">{dayText(p.sentOn)}{p.acceptedOn && <span className="block text-[13px] text-ink-3">accepted {dayText(p.acceptedOn)}</span>}</span> },
            ]}
            empty={<Empty title="No handovers in the last 30 days" />}
          />
        </Card>
      </div>
    </>
  );
}
