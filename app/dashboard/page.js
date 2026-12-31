'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { approvalsAPI, expensesAPI, paymentsAPI, payrollRunsAPI, projectsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useMoney } from '../../hooks/useMoney';
import { canManageProjects, canSeeSalaries, hasFullAccess } from '../../lib/roles';
import { formatDay, formatMonth, formatRange, plural, shortDate } from '../../lib/people';
import { isOverdue, needsHelp } from '../../lib/projects';
import WaitingStrip from '../../components/WaitingStrip';
import { MonthlyBars, SERIES } from '../../components/charts';
import { Badge, Blocks, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Stat, StatusBadge, Stats } from '../../components/ui';

const rows = (promise) => promise.then((res) => res.data.data || []).catch(() => []);

export default function DashboardPage() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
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

  const months = useMemo(
    () => (stats.monthlyFinance || []).slice(-6).map((r) => ({ name: formatMonth(r.month, 'short'), income: r.income || 0, expenses: r.expenses || 0, payroll: r.payroll || 0, profit: r.profit || 0 })),
    [stats.monthlyFinance],
  );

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
  const attention = [
    ...waitingRuns.map((r) => ({ id: r._id, href: '/hr?tab=requests', title: `${formatMonth(r.month)} salary sheet`, detail: r.status === 'approved' ? 'Approved, not marked as paid yet' : r.status === 'amendment_requested' ? 'Changes were requested' : `Waiting for your approval, ${plural(r.employeeCount, 'person', 'people')}`, status: r.status })),
    ...waiting.map((r) => {
      const [what, detail] = asked[r.kind](r);
      return { id: r._id, href: '/dashboard/approvals', title: `${r.employee?.employeeName || r.requesterName || 'Someone'} ${what}`, detail, status: 'approve' };
    }),
    ...[...hr, ...accounts, ...changes, ...development].map((r) => ({ id: r._id, href: r.href, title: r.title, detail: r.by ? `From ${r.by}` : 'Waiting for your answer', status: 'approve' })),
    ...data.projects.filter((p) => isOverdue(p) || needsHelp(p)).map((p) => ({ id: p._id, href: `/dashboard/projects/${p._id}`, title: p.name, detail: isOverdue(p) ? `Deadline was ${shortDate(p.deadline)}` : p.deadline ? `Due ${shortDate(p.deadline)}` : 'No deadline', status: isOverdue(p) ? 'overdue' : p.healthStatus })),
    ...data.pending.map((p) => ({ id: p._id, href: p.project ? `/dashboard/projects/${p.project._id}?tab=finance` : '/dashboard/projects', title: `Payment due from ${p.project?.name || 'a project'}`, detail: `${money.text(p.amount, p.currency)}, ${shortDate(p.date)}`, status: 'pending' })),
  ];
  const activity = [
    ...data.recent.filter((p) => p.status !== 'pending').map((p) => ({ id: p._id, date: p.date, title: p.project?.name || 'Payment', detail: 'Payment received', amount: money.show(p.amount, p.currency), incoming: true })),
    ...data.expenses.map((e) => ({ id: e._id, date: e.date, title: e.title, detail: 'Expense', amount: money.show(e.amount, e.currency) })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 7);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={formatDay(new Date().toLocaleDateString('en-CA'))}
        actions={canManageProjects(user) && <Link href="/dashboard/projects/new" className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New project</Link>}
      />
      <div className="space-y-6">
        <WaitingStrip except={waiting.length ? '/dashboard/approvals' : undefined} />
        <Stats>
          <Stat label="Net earned" value={money.show(stats.netEarnedUSD, 'USD', { round: true })} note="After platform fees, all time" />
          <Stat label={showSalaries ? 'Spent, with payroll' : 'Spent on expenses'} value={money.show((stats.totalExpensesUSD || 0) + (stats.totalPayrollUSD || 0), 'USD', { round: true })} note={`${(stats.expenseRatio || 0).toFixed(0)}% of what was earned`} />
          <Stat label={showSalaries ? 'Profit' : 'Profit before salaries'} value={money.show(stats.businessProfitUSD, 'USD', { round: true })} tone={stats.businessProfitUSD < 0 ? 'bad' : undefined} />
          <Stat label="Payments due to you" value={money.show(stats.pendingAmountUSD, 'USD', { round: true })} note={plural(data.pending.length, 'payment')} />
        </Stats>

        <div className="grid gap-6 xl:grid-cols-3">
          <Card title="Money in and out" description="Last six months" className="xl:col-span-2">
            {months.length ? (
              <MonthlyBars
                label="Income, expenses and payroll by month"
                data={months}
                axis={(v) => money.axis(v, 'USD')}
                format={(v) => money.short(v, 'USD')}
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

          <Card title="Needs attention" action={!!attention.length && <span className="text-[13px] text-ink-3">{attention.length}</span>} flush className="order-first xl:order-none">
            {attention.length ? (
              <ul className="max-h-[352px] divide-y divide-line overflow-y-auto border-t border-line">
                {attention.map((a) => (
                  <li key={a.id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
                    <div className="min-w-0">
                      <Link href={a.href} className="stretch block truncate font-medium">{a.title}</Link>
                      <p className="truncate text-[13px] text-ink-3">{a.detail}</p>
                    </div>
                    {a.status === 'overdue' ? <Badge tone="bad" dot>Overdue</Badge> : a.status === 'approve' ? <Badge tone="warn" dot>To approve</Badge> : <StatusBadge status={a.status} />}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="All clear">Late projects, requests to approve and unpaid work show up here.</Empty>
            )}
          </Card>
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-3">
          <Card
            title="Projects"
            description={`${stats.activeProjects || 0} active, ${stats.completedProjects || 0} completed, ${stats.overdueProjects || 0} overdue`}
            action={<Link href="/dashboard/projects" className="link inline-flex items-center gap-1">All projects <ArrowRight size={14} strokeWidth={1.5} /></Link>}
            flush
            className="xl:col-span-2"
          >
            <DataTable
              label="Recent projects"
              rows={data.projects.slice(0, 6)}
              columns={[
                { label: 'Project', cell: (p) => <span className="block min-w-0"><Link href={`/dashboard/projects/${p._id}`} className="stretch block font-medium">{p.name}</Link><span className="text-[13px] text-ink-3">{p.clientName || 'No client'}</span></span> },
                { label: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
                { label: 'Progress', cell: (p) => <Blocks value={p.completionPercent} /> },
                { label: 'Net earned', right: true, cell: (p) => <span className="font-medium text-ink">{money.show(p.netEarned || p.totalEarned, p.currency)}</span> },
              ]}
              empty={<Empty title="No projects yet" action={canManageProjects(user) && <Link href="/dashboard/projects/new" className="btn-secondary">Add the first project</Link>}>Everything else, like payments and hours, hangs off a project.</Empty>}
            />
          </Card>

          <div className="space-y-6">
            <Card title="Still to come">
              <dl className="space-y-3">
                {[['Expected from projects', stats.expectedRevenueUSD], ['Not received yet', stats.outstandingUSD], ['Platform fees paid', stats.totalFeesUSD]].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4">
                    <dt className="text-ink-2">{label}</dt>
                    <dd className="text-right font-medium">{money.show(value, 'USD')}</dd>
                  </div>
                ))}
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-ink-2">Billed hours</dt>
                  <dd className="text-right font-medium">{(stats.totalHours || 0).toFixed(1)} h<span className="block text-[13px] font-normal text-ink-3">{money.short(stats.avgHourlyRate, 'USD')} average an hour</span></dd>
                </div>
              </dl>
            </Card>
            <Card title="Latest money moves" flush>
              {activity.length ? (
                <ul className="divide-y divide-line border-t border-line">
                  {activity.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-4 px-5 py-3">
                      <div className="min-w-0"><p className="truncate font-medium">{a.title}</p><p className="text-[13px] text-ink-3">{a.detail}, {shortDate(a.date)}</p></div>
                      <span className={`shrink-0 text-right font-medium ${a.incoming ? 'text-brand' : ''}`}>{a.amount}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Nothing yet">Payments and expenses will be listed here.</Empty>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
