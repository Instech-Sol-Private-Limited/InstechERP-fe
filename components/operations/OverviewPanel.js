'use client';

import Link from 'next/link';
import { operationsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { formatDay, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import AttentionList from '../AttentionList';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';

const PAGE = '/operations?tab=';

export default function OverviewPanel() {
  const { data, failed, load } = useRecords(operationsAPI.overview);
  if (failed) return <LoadError what="the overview" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { attention, figures: f, renewals } = data;
  return (
    <>
      <PageHeader title="Operations overview" description="What the office needs to keep working" />
      <div className="space-y-6">
        <Stats>
          <Stat label="Requests for help" value={f.help} href={`${PAGE}help`} tone={f.urgent ? 'bad' : undefined} note={f.urgent ? `${f.urgent} urgent` : f.hours !== null ? `Solved in ${f.hours < 48 ? plural(f.hours, 'hour') : plural(Math.round(f.hours / 24), 'day')} on average` : 'Nobody is waiting'} />
          <Stat label="To buy" value={f.toBuy} href={`${PAGE}buying`} note={f.coming ? `${f.coming} on the way` : 'Nothing on the way'} />
          <Stat label="Equipment" value={f.equipment} href={`${PAGE}equipment`} note={`${f.spare} spare, ${f.repair} in repair`} />
          <Stat label="Subscriptions a month" value={formatMoney(f.monthly, 'PKR')} href={`${PAGE}subscriptions`} note={plural(f.subscriptions, 'subscription')} />
        </Stats>
        {attention.length ? <AttentionList items={attention} /> : <Card flush><Empty title="Nothing waits for Operations">Requests for help, things to buy, renewals and repairs show up here.</Empty></Card>}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card title="Next renewals" action={<Link href={`${PAGE}subscriptions`} className="link">All subscriptions</Link>} flush>
            {renewals.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {renewals.map((s) => (
                  <li key={s._id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
                    <div className="min-w-0"><Link href={`${PAGE}subscriptions&open=${s._id}`} className="stretch break-words font-medium">{s.name}</Link><p className="text-[13px] text-ink-3">{formatDay(s.next)}, {s.renewsItself ? 'by itself' : 'has to be paid'}</p></div>
                    <span className="shrink-0 font-medium">{formatMoney(s.amount, s.currency)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty title="No subscriptions yet">Add software, domains and internet, and nothing runs out by surprise.</Empty>}
          </Card>
          <Card title="Paid for, but not used" description="Places in subscriptions that nobody has" flush>
            {f.unused.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {f.unused.map((s) => (
                  <li key={s._id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
                    <div className="min-w-0"><Link href={`${PAGE}subscriptions&open=${s._id}`} className="stretch break-words font-medium">{s.name}</Link><p className="text-[13px] text-ink-3">about {formatMoney(s.monthly, 'PKR')} a month</p></div>
                    <Badge tone="warn">{s.free} free</Badge>
                  </li>
                ))}
              </ul>
            ) : <Empty title="Nothing is paid for without use">Say how many people a subscription is for and who uses it, to see this.</Empty>}
          </Card>
        </div>
      </div>
    </>
  );
}
