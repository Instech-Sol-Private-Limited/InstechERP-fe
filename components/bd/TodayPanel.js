'use client';

import Link from 'next/link';
import { bdAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { dayText, projectLink } from '../../lib/delivery';
import { formatDay } from '../../lib/people';
import { BD_TEAMS, bdTeamsOf, hasFullAccess, runsBd } from '../../lib/roles';
import AttentionList from '../AttentionList';
import WaitingStrip from '../WaitingStrip';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person, Stat, Stats } from '../ui';

export default function TodayPanel() {
  const { user } = useAuth();
  const { data, failed, load } = useRecords(bdAPI.today);
  if (failed) return <LoadError what="your day" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { stats } = data;
  const manages = runsBd(user);
  const teams = bdTeamsOf(user);
  const sends = teams.includes('upwork') || teams.includes('fiverr');
  const [addTo, addText] = { upwork: ['/bd?tab=log&add=1', 'Log a proposal'], fiverr: ['/bd?tab=fiverr&add=1', 'Add a buyer or offer'], outreach: ['/bd?tab=outreach', 'Start outreach'] }[teams[0]];
  const logged = (p) => p.teams.reduce((s, t) => s + p[t], 0);
  return (
    <>
      <PageHeader title="Business development" description={user.role !== 'bd_manager' && formatDay(data.today)} actions={user.role !== 'bd_manager' && <><Link href="/bd?tab=handovers" className="btn-secondary">Handovers</Link><Link href={addTo} className="btn-primary">{addText}</Link></>} />
      <div className="space-y-6">
        <WaitingStrip except="/bd?tab=today" />
        {data.items.length ? <AttentionList items={data.items} /> : <Card><p className="text-ink-2">Nothing to follow up or ask for today.</p></Card>}
        <Stats>
          {sends && <Stat label={teams.includes('upwork') ? 'Proposals and offers today' : 'Offers today'} value={stats.sentToday} note={`${stats.sentMonth} this month`} href={teams.includes('upwork') ? '/bd?tab=log' : '/bd?tab=fiverr'} />}
          {teams.includes('fiverr') && <Stat label="Fiverr buyers today" value={stats.buyersToday} href="/bd?tab=fiverr" />}
          {teams.includes('outreach') && <Stat label="People contacted today" value={stats.contactedToday} href="/bd?tab=outreach" />}
          <Stat label="Open leads" value={stats.open} href="/bd?tab=leads" />
          <Stat label="Won this month" value={stats.won} note={stats.won ? `Worth ${formatMoney(stats.wonValue)}` : undefined} href="/bd?tab=leads&show=won" />
          <Stat label="To ask clients for" value={formatMoney(stats.ready)} note={`${formatMoney(stats.requested)} asked, not paid yet`} href="/delivery?tab=milestones" />
        </Stats>
        <div className={`grid gap-6 ${manages ? 'xl:grid-cols-2' : ''}`}>
          {manages && (
            <Card title="Logged today" flush>
              <DataTable
                label="Logged today"
                rows={data.team}
                columns={[
                  { label: 'Person', cell: (p) => <Person name={p.name} /> },
                  ...BD_TEAMS.map(([id, text]) => ({ label: text, right: true, cell: (p) => (p.teams.includes(id) || p[id] > 0 ? p[id] : '—') })),
                  { label: 'So far', cell: (p) => (logged(p) ? <Badge tone="good">Started</Badge> : <Badge tone="warn">Nothing yet</Badge>) },
                ]}
                empty={<Empty title="No BD executives yet">They show up here once they have a login.</Empty>}
              />
            </Card>
          )}
          <Card title="Next payments" description="By the date their work should be finished" action={<Link href="/delivery?tab=milestones" className="link">Milestone tracker</Link>} flush>
            <DataTable
              label="Next payments"
              rows={data.next}
              columns={[
                { label: 'Payment', cell: (s) => <span><Link href={projectLink(s.project._id)} className="font-medium hover:underline">{s.title}</Link><span className="block text-[13px] text-ink-3">{s.project.name}</span></span> },
                { label: 'Finished by', cell: (s) => <span className={s.late ? 'text-bad' : ''}>{s.due ? dayText(s.due) : 'No date'}{s.late && ', late'}</span> },
                { label: 'Amount', right: true, cell: (s) => formatMoney(s.amount, s.currency) },
              ]}
              empty={<Empty title="No payments planned">They come with the milestones of each project.</Empty>}
            />
          </Card>
        </div>
        {hasFullAccess(user) && <p className="text-ink-3">Moving from the old BD sheets? <Link href="/bd/import" className="link">Import them from a prepared file</Link></p>}
      </div>
    </>
  );
}
