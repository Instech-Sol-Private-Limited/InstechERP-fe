'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { approvalsAPI, expensesAPI, paymentsAPI, payrollRunsAPI, projectsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useWaitingCounts } from '../../contexts/WaitingContext';
import { useMoney } from '../../hooks/useMoney';
import { toPKR } from '../../lib/currency';
import { canManageProjects, canSeeSalaries, hasFullAccess } from '../../lib/roles';
import { formatDay, formatMonth, formatRange, localToday, plural, shiftMonth, shortDate, thisMonth } from '../../lib/people';
import { isOverdue, needsHelp } from '../../lib/projects';
import HealthBadge from '../../components/HealthBadge';
import WaitingStrip from '../../components/WaitingStrip';
import { MonthlyBars, SERIES } from '../../components/charts';
import { Card, Empty, LoadError, PageLoading, Stat, Stats } from '../../components/ui';

const SHOWN = 5;
const LIST = 'divide-y divide-line';
const rows = (promise) => promise.then((res) => res.data.data || []).catch(() => []);

export default function DashboardPage() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [allShown, setAllShown] = useState(false);
  const [allDue, setAllDue] = useState(false);
  const counts = useWaitingCounts();
  const stats = data?.stats || {};
  const money = useMoney(stats.exchangeRate);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [s, projects, recent, pending, expenses, requests, runs] = await Promise.all([
        projectsAPI.stats(),
        rows(projectsAPI.list({ limit: 200, sort: '-updatedAt' })),
        rows(paymentsAPI.list({ limit: 6, sort: '-date' })),
        rows(paymentsAPI.list({ limit: 100, status: 'pending' })),
        rows(expensesAPI.list({ limit: 6, sort: '-date' })),
        approvalsAPI.list().then((res) => res.data.data).catch(() => ({})),
        showSalaries ? rows(payrollRunsAPI.list()) : [],
      ]);
      setData({ stats: s.data.data || {}, projects, recent, pending, expenses, requests, runs });
    } catch {
      setFailed(true);
    }
  }, [showSalaries]);
  useEffect(() => {
    load();
  }, [load]);

  // The server adds this up in dollars. It is shown in rupees, like the reports, so the same month reads the same on both pages.
  const months = useMemo(() => {
    const known = Object.fromEntries((stats.monthlyFinance || []).map((r) => [r.month, r]));
    const pkr = (r, key) => toPKR(r?.[key] || 0, 'USD', stats.exchangeRate);
    return [5, 4, 3, 2, 1, 0].map((back) => {
      const month = shiftMonth(thisMonth(), -back);
      const r = known[month];
      return { month, name: formatMonth(month, 'short'), income: pkr(r, 'income'), expenses: pkr(r, 'expenses'), payroll: pkr(r, 'payroll'), profit: pkr(r, 'profit') };
    });
  }, [stats.monthlyFinance, stats.exchangeRate]);

  if (failed) return <LoadError what="the dashboard" onRetry={load} />;
  if (!data) return <PageLoading />;

  const { waiting = [], hr = [], accounts = [], projects: changes = [], development = [] } = data.requests;
  const asked = {
    leave: (r) => ['asked for leave', formatRange(r.startDate, r.endDate)],
    expense: (r) => ['asked for an expense', `${r.title}, ${money.text(r.amount, r.currency)}`],
    attendance: (r) => ['corrected their attendance', formatDay(r.date)],
    payroll: (r) => ['asked about their salary', formatMonth(r.month)],
  };
  const waitingRuns = data.runs.filter((r) => (hasFullAccess(user) ? ['submitted', 'under_review', 'approved'] : ['amendment_requested']).includes(r.status));
  const today = localToday();
  const requests = [
    ...waitingRuns.map((r) => ({ id: r._id, href: '/hr?tab=requests', title: `${formatMonth(r.month)} salary sheet`, detail: r.status === 'approved' ? 'Approved, not marked as paid yet' : r.status === 'amendment_requested' ? 'Changes were requested' : `Waiting for your approval, ${plural(r.employeeCount, 'person', 'people')}`, answer: ['submitted', 'under_review'].includes(r.status) })),
    ...waiting.map((r) => {
      const [what, detail] = asked[r.kind](r);
      return { id: r._id, href: '/dashboard/approvals', title: `${r.employee?.employeeName || r.requesterName || 'Someone'} ${what}`, detail, answer: true };
    }),
    ...[...hr, ...accounts, ...changes, ...development].map((r) => ({ id: r._id, href: r.href, title: r.title, detail: r.by ? `From ${r.by}` : 'Waiting for your answer', answer: true })),
  ];
  const isLate = (p) => String(p.date).slice(0, 10) < today;
  const due = [...data.pending].sort((a, b) => new Date(a.date) - new Date(b.date));
  const late = due.filter(isLate);
  const paymentLink = (p) => (p.project ? `/dashboard/projects/${p.project._id}?tab=finance` : '/dashboard/projects');
  const needs = [
    ...requests.sort((a, b) => b.answer - a.answer),
    ...late.map((p) => ({ id: p._id, href: paymentLink(p), title: `${p.project?.name || 'A project'} payment is late`, detail: `${money.text(p.amount, p.currency)}, due ${shortDate(p.date)}` })),
  ];
  const elsewhere = Object.entries(counts).some(([href, n]) => n > 0 && href !== '/dashboard/approvals');

  // Projects that need help first, then the ones whose deadline comes next.
  const running = data.projects.filter((p) => p.status === 'active' && !['delivered', 'support'].includes(p.deliveryStage));
  const inTrouble = (p) => isOverdue(p) || needsHelp(p);
  const watch = [...running].sort((a, b) => inTrouble(b) - inTrouble(a) || (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, SHOWN);
  const troubled = running.filter(inTrouble).length;

  const activity = [
    ...data.recent.filter((p) => p.status !== 'pending').map((p) => ({ id: p._id, href: paymentLink(p), date: p.date, title: p.project?.name || 'Payment', detail: 'Payment received', amount: money.show(p.amount, p.currency), incoming: true })),
    ...data.expenses.filter((e) => e.status !== 'pending').map((e) => ({ id: e._id, href: '/dashboard/expenses', date: e.date, title: e.title, detail: 'Expense', amount: money.show(e.amount, e.currency) })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 4);

  const [before, now] = months.slice(-2);
  const nameOf = (m) => formatMonth(m.month).split(' ')[0];
  const out = (m) => m.expenses + m.payroll;
  const pkr = (n) => money.show(n, 'PKR', { round: true });
  const last = (n) => `${money.short(n, 'PKR')} in ${nameOf(before)}`;
  // Salaries are paid after the month ends, so until then the month looks better than it is.
  const salariesOpen = showSalaries && !now.payroll;
  const moneyRow = (r) => (
    <li key={r.id} className="relative flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
      <div className="min-w-0"><Link href={r.href} className="stretch block truncate font-medium">{r.title}</Link><p className="text-[13px] text-ink-3">{r.detail}</p></div>
      <span className={`shrink-0 text-right font-medium ${r.incoming ? 'text-brand' : ''}`}>{r.amount}</span>
    </li>
  );

  return (
    <div className="space-y-6">
      {needs.length > 0 ? (
        <Card title="Needs you" action={needs.length > SHOWN && <button type="button" onClick={() => setAllShown(!allShown)} className="link">{allShown ? 'Show fewer' : `Show all ${needs.length}`}</button>} flush>
          <ul className={LIST}>
            {(allShown ? needs : needs.slice(0, SHOWN)).map((n) => (
              <li key={n.id} className="relative flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
                <div className="min-w-0 md:flex md:items-baseline md:gap-3">
                  <Link href={n.href} className="stretch line-clamp-2 font-medium md:line-clamp-1">{n.title}</Link>
                  <p className="text-[13px] text-ink-3 md:shrink-0">{n.detail}</p>
                </div>
                <span className="flex h-7 shrink-0 items-center gap-1 text-[13px] font-medium text-brand" aria-hidden="true">{n.answer ? 'Answer' : 'Open'} <ArrowRight size={14} strokeWidth={1.75} /></span>
              </li>
            ))}
          </ul>
        </Card>
      ) : !elsewhere && <p className="flex items-center gap-2 text-ink-2"><CheckCircle2 size={18} strokeWidth={1.75} className="text-brand" aria-hidden="true" /> Nothing waits for your answer right now.</p>}
      <WaitingStrip except={requests.length ? '/dashboard/approvals' : undefined} />

      <Stats>
        <Stat label={`Money in, ${nameOf(now)}`} href="/dashboard/reports" value={pkr(now.income)} note={last(before.income)} />
        <Stat label={`${showSalaries ? 'Money out' : 'Expenses'}, ${nameOf(now)}`} href={now.payroll ? '/dashboard/reports' : '/dashboard/expenses'} value={pkr(out(now))} note={<>{last(out(before))}{before.payroll > 0 && <span className="block">with {money.short(before.payroll, 'PKR')} salaries</span>}</>} />
        <Stat label={`${showSalaries ? 'Profit' : 'Profit before salaries'}, ${nameOf(now)}`} href="/dashboard/reports" value={pkr(now.profit)} tone={now.profit < 0 ? 'bad' : undefined} note={<>{last(before.profit)}{salariesOpen && <span className="block text-warn">Salaries are not paid yet</span>}</>} />
        <Stat label="Payments due" href={due.length ? '#payments-due' : undefined} value={pkr(toPKR(stats.pendingAmountUSD, 'USD', stats.exchangeRate))} note={due.length ? `${plural(due.length, 'open payment')}, ${late.length ? `${late.length} late` : 'none late'}` : 'Nothing to wait for'} />
      </Stats>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Money in and out" description="Last six months" className="xl:col-span-2">
          {months.some((m) => m.income || out(m)) ? (
            <MonthlyBars
              height={230}
              label={showSalaries ? 'Income, expenses and payroll by month' : 'Income and expenses by month'}
              data={months}
              axis={(v) => money.axis(v, 'PKR')}
              format={(v) => money.short(v, 'PKR')}
              series={[
                { key: 'income', name: 'Income', color: SERIES.income },
                { key: 'expenses', name: 'Expenses', color: SERIES.expenses, stack: showSalaries ? 'out' : undefined },
                ...(showSalaries ? [{ key: 'payroll', name: 'Payroll', color: SERIES.payroll, stack: 'out', top: true }] : []),
              ]}
              extra={[{ key: 'profit', name: showSalaries ? 'Profit' : 'Profit before salaries' }]}
            />
          ) : (
            <Empty title="No money recorded yet">Payments and expenses appear here once you add them.</Empty>
          )}
        </Card>
        <Card
          title={troubled ? 'Projects to watch' : 'Next deadlines'}
          description={`${running.length} in progress, ${troubled ? `${troubled} late or at risk` : 'all on track'}`}
          action={<Link href="/dashboard/projects" className="link">All projects</Link>}
          flush
        >
          {watch.length ? (
            <ul className={LIST}>
              {watch.map((p) => (
                <li key={p._id} className="relative flex items-center justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-canvas">
                  <div className="min-w-0"><Link href={`/dashboard/projects/${p._id}`} className="stretch block truncate font-medium">{p.name}</Link><p className={`text-[13px] ${isOverdue(p) ? 'text-bad' : 'text-ink-3'}`}>{p.deadline ? `${isOverdue(p) ? 'Was due' : 'Due'} ${shortDate(p.deadline)}` : 'No deadline'}</p></div>
                  <HealthBadge project={p} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No projects in progress" action={canManageProjects(user) && <Link href="/dashboard/projects/new" className="btn-secondary">Add a project</Link>} />
          )}
        </Card>
      </div>

      <div className={`grid items-start gap-6 ${due.length ? 'xl:grid-cols-2' : ''}`}>
        <Card title="Latest money moves" flush>
          {activity.length ? <ul className={LIST}>{activity.map((a) => moneyRow({ ...a, detail: `${a.detail}, ${shortDate(a.date)}` }))}</ul> : <Empty title="Nothing yet">Payments and expenses will be listed here.</Empty>}
        </Card>
        {due.length > 0 && (
          <div id="payments-due" className="min-w-0 scroll-mt-24">
            <Card title="Payments due" action={due.length > 4 && <button type="button" onClick={() => setAllDue(!allDue)} className="link">{allDue ? 'Show fewer' : `Show all ${due.length}`}</button>} flush>
              <ul className={LIST}>{(allDue ? due : due.slice(0, 4)).map((p) => moneyRow({ id: p._id, href: paymentLink(p), title: p.project?.name || 'Payment', detail: <span className={isLate(p) ? 'text-bad' : ''}>{isLate(p) ? 'Was due' : 'Due'} {shortDate(p.date)}</span>, amount: money.show(p.amount, p.currency) }))}</ul>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
