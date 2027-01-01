'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { approvalsAPI, founderAPI, payrollRunsAPI, projectsAPI } from '../../lib/api';
import { useWaitingCounts } from '../../contexts/WaitingContext';
import { useMoney } from '../../hooks/useMoney';
import { GOAL_STATES, STATES, withUnit } from '../../lib/founder';
import { formatDay, formatMonth, plural, shortDate } from '../../lib/people';
import { isOverdue, needsHelp } from '../../lib/projects';
import HealthBadge from '../HealthBadge';
import WaitingStrip from '../WaitingStrip';
import { RequestRow } from '../approvals';
import { MonthlyBars, SERIES } from '../charts';
import { Badge, Card, Empty, LoadError, PageLoading, Stat, Stats } from '../ui';
import NextMeetings from '../meetings/NextMeetings';
import { Before } from './HealthPanel';
import Setup from './Setup';

const LIST = 'divide-y divide-line';
const SHOWN = 5;
const OPEN_SHEETS = ['submitted', 'under_review', 'approved'];

// What to know first, in one or two sentences.
function headline({ cash, counts }) {
  const known = counts.good + counts.watch + counts.bad;
  const first = cash.start === null ? '' : cash.emptyOn ? `With the work agreed so far, the money lasts until ${shortDate(cash.emptyOn)}.` : 'With the work agreed so far, the money lasts for more than six months.';
  const second = !known ? '' : counts.bad ? `${counts.bad} of ${known} health figures ${counts.bad === 1 ? 'needs' : 'need'} action.` : counts.watch ? `Nothing is wrong, ${plural(counts.watch, 'figure needs', 'figures need')} an eye.` : 'All health figures are good.';
  return [first, second].filter(Boolean).join(' ');
}

function Needs({ requests, links, onChanged }) {
  const [all, setAll] = useState(false);
  const total = requests.length + links.length;
  // Requests are answered right here. The rest opens where its details are.
  const shownRequests = all ? requests : requests.slice(0, 3);
  const shownLinks = all ? links : links.slice(0, Math.max(SHOWN - shownRequests.length, 2));
  const hidden = total - shownRequests.length - shownLinks.length;
  return (
    <Card title="Needs you" action={(hidden > 0 || all) && <button type="button" onClick={() => setAll(!all)} className="link">{all ? 'Show fewer' : `Show all ${total}`}</button>} flush>
      <ul className={LIST}>
        {shownLinks.map((n) => (
          <li key={n.id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
            <div className="min-w-0"><Link href={n.href} className="stretch line-clamp-2 font-medium">{n.title}</Link><p className="text-[13px] text-ink-3">{n.detail}</p></div>
            <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand" aria-hidden="true">Open <ArrowRight size={14} strokeWidth={1.75} /></span>
          </li>
        ))}
        {shownRequests.map((r) => <RequestRow key={r._id} request={r} onChanged={onChanged} />)}
      </ul>
    </Card>
  );
}

export default function FounderHome() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const counts = useWaitingCounts();
  const money = useMoney(data?.home.cash.rate);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [home, requests, projects, runs] = await Promise.all([
        founderAPI.home(),
        approvalsAPI.list().then((res) => res.data.data).catch(() => ({})),
        projectsAPI.list({ limit: 200, sort: '-updatedAt' }).then((res) => res.data.data || []).catch(() => []),
        payrollRunsAPI.list().then((res) => res.data.data || []).catch(() => []),
      ]);
      setData({ home: home.data.data, requests, projects, runs });
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadError what="your home page" onRetry={load} />;
  if (!data) return <PageLoading />;

  const { home, requests, projects, runs } = data;
  const { cash, week, goals } = home;
  const { waiting = [], hr = [], accounts = [], projects: changes = [], development = [] } = requests;
  const links = [
    ...runs.filter((r) => OPEN_SHEETS.includes(r.status)).map((r) => ({ id: r._id, href: '/hr?tab=requests', title: `${formatMonth(r.month)} salary sheet`, detail: r.status === 'approved' ? 'Approved, not marked as paid yet' : `Waiting for your approval, ${plural(r.employeeCount, 'person', 'people')}` })),
    ...[...hr, ...accounts, ...changes, ...development].map((r) => ({ id: r._id, href: r.href, title: r.title, detail: r.by ? `From ${r.by}` : 'Waiting for your answer' })),
    ...home.decisions.map((d) => ({ id: d._id, href: '/founder?tab=decisions', title: `Look back: ${d.title}`, detail: `Decided on ${shortDate(d.decidedOn)}` })),
  ];
  const quiet = !links.length && !waiting.length;
  const elsewhere = Object.entries(counts).some(([href, n]) => n > 0 && href !== '/dashboard/approvals');

  const running = projects.filter((p) => p.status === 'active' && !['delivered', 'support'].includes(p.deliveryStage));
  const inTrouble = (p) => isOverdue(p) || needsHelp(p);
  const troubled = running.filter(inTrouble).length;
  const watch = [...running].sort((a, b) => inTrouble(b) - inTrouble(a) || (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, SHOWN);

  const pkr = (n) => money.show(n, 'PKR', { round: true });
  const months = [...home.months].reverse().map((m) => ({ ...m, name: formatMonth(m.month, 'short') }));
  const recorded = months.filter((m) => m.income || m.expenses || m.payroll);
  const owed = recorded.filter((m) => m.salaries === 'owed').pop();
  const happened = week.rows.filter((r) => r.value || r.before);

  return (
    <div className="space-y-6">
      {headline(home) && <p className="max-w-3xl text-[17px] font-semibold leading-7">{headline(home)}</p>}
      {quiet ? !elsewhere && <p className="flex items-center gap-2 text-ink-2"><CheckCircle2 size={18} strokeWidth={1.75} className="text-brand" aria-hidden="true" /> Nothing waits for your answer right now.</p> : null}
      <WaitingStrip except="/dashboard/approvals" />
      {home.setup && <Setup steps={home.setup} onHidden={load} />}

      <Stats>
        <Stat label="In the bank now" href="/accounts?tab=bank" value={cash.start === null ? 'Not known' : pkr(cash.start)} note={cash.start === null ? 'Add your bank accounts' : undefined} />
        <Stat label="Clients pay in 30 days" href="/founder?tab=cash" value={pkr(cash.soon)} note={cash.late ? `${money.short(cash.late, 'PKR')} of it is late` : 'Nothing is late'} />
        <Stat label="Lowest point in 6 months" href="/founder?tab=cash" value={cash.start === null ? 'Not known' : pkr(cash.lowest.balance)} tone={cash.start !== null && cash.lowest.balance < 0 ? 'bad' : undefined} note={cash.start === null ? undefined : formatDay(cash.lowest.day)} />
        <Stat label="At work today" href="/hr?tab=dashboard" value={week.people ? `${week.people - week.away.length} of ${week.people}` : 'Nobody yet'} note={!week.people ? 'Add the employees' : week.away.length ? `On leave: ${week.away.slice(0, 3).join(', ')}${week.away.length > 3 ? ` and ${week.away.length - 3} more` : ''}` : 'Nobody is on leave'} />
      </Stats>

      <div className="grid items-start gap-6 xl:grid-cols-5">
        <div className="min-w-0 space-y-6 xl:col-span-3">
          {!quiet && <Needs requests={waiting} links={links} onChanged={load} />}
          <Card title="Money in and out" description={`The last six full months${owed ? `. Salaries for ${formatMonth(owed.month)} are included, though not all are marked as paid` : ''}`}>
            {recorded.length ? (
              <MonthlyBars
                height={230}
                label="Income, expenses and salaries by month"
                data={months}
                axis={(v) => money.axis(v, 'PKR')}
                format={(v) => money.short(v, 'PKR')}
                series={[{ key: 'income', name: 'Income', color: SERIES.income }, { key: 'expenses', name: 'Expenses', color: SERIES.expenses, stack: 'out' }, { key: 'payroll', name: 'Salaries', color: SERIES.payroll, stack: 'out', top: true }]}
                extra={[{ key: 'profit', name: 'Profit' }]}
              />
            ) : <Empty title="No full month recorded yet">Payments, expenses and salaries appear here.</Empty>}
          </Card>
        </div>
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <NextMeetings />
          {home.signals.length > 0 && (
            <Card title="Company health" action={<Link href="/founder?tab=health" className="link">All figures</Link>} flush>
              <ul className={LIST}>
                {home.signals.slice(0, SHOWN).map((s) => (
                  <li key={s.key} className="relative flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
                    <div className="min-w-0"><Link href={s.href} className="stretch font-medium">{s.label}: {withUnit(s.value, s.unit)}</Link><p className="text-[13px]"><Before signal={s} /></p></div>
                    <Badge tone={STATES[s.state][0]} dot>{STATES[s.state][1]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="The last 7 days" description="Next to the 7 days before" flush>
            {happened.length ? (
              <ul className={LIST}>
                {happened.map((r) => (
                  <li key={r.key} className="relative flex items-baseline justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
                    <Link href={r.href} className="stretch text-ink-2">{r.label}</Link>
                    <span className="shrink-0 text-right"><span className="font-semibold">{r.unit === 'PKR' ? money.short(r.value, 'PKR') : r.value}</span> <span className="text-[13px] text-ink-3">was {r.unit === 'PKR' ? money.short(r.before, 'PKR') : r.before}</span></span>
                  </li>
                ))}
              </ul>
            ) : <Empty title="A quiet week">Nothing was recorded in the last 14 days.</Empty>}
          </Card>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card title={troubled ? 'Projects to watch' : 'Next deadlines'} description={running.length ? `${running.length} in progress, ${troubled ? `${troubled} late or at risk` : 'all on track'}` : undefined} action={<Link href="/dashboard/projects" className="link">All projects</Link>} flush>
          {watch.length ? (
            <ul className={LIST}>
              {watch.map((p) => (
                <li key={p._id} className="relative flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
                  <div className="min-w-0"><Link href={`/dashboard/projects/${p._id}`} className="stretch block truncate font-medium">{p.name}</Link><p className={`text-[13px] ${isOverdue(p) ? 'text-bad' : 'text-ink-3'}`}>{p.deadline ? `${isOverdue(p) ? 'Was due' : 'Due'} ${shortDate(p.deadline)}` : 'No deadline'}</p></div>
                  <HealthBadge project={p} />
                </li>
              ))}
            </ul>
          ) : <Empty title="No projects in progress" action={<Link href="/dashboard/projects/new" className="btn-secondary">Add a project</Link>} />}
        </Card>
        <Card title="Goals for this quarter" action={<Link href="/founder?tab=goals" className="link">All goals</Link>} flush>
          {goals.list.length ? (
            <ul className={LIST}>
              {goals.list.map((g) => (
                <li key={g._id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span className="min-w-0 truncate font-medium">{g.title}</span>
                  <span className="flex shrink-0 items-center gap-3">{g.progress !== null && <span className="text-ink-3">{g.progress}%</span>}<Badge tone={GOAL_STATES[g.state][0]} dot>{GOAL_STATES[g.state][1]}</Badge></span>
                </li>
              ))}
            </ul>
          ) : <Empty title="No goals yet" action={<Link href="/founder?tab=goals&add=1" className="btn-secondary">Set the first one</Link>}>Three to five things the company should reach by the end of the quarter.</Empty>}
        </Card>
      </div>
    </div>
  );
}
