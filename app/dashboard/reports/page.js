'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { payrollRunsAPI, reportsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useMoney } from '../../../hooks/useMoney';
import { canSeeSalaries } from '../../../lib/roles';
import { usePageExport } from '../../../hooks/usePageExport';
import { formatMonth, plural, sentence, thisMonth } from '../../../lib/people';
import { HEALTH, PLATFORMS, PROJECT_STATUSES, labelOf } from '../../../lib/projects';

const HEALTH_NAMES = [['late', 'Late'], ...HEALTH, ['delivered', 'Delivered'], ...PROJECT_STATUSES];
import MonthPicker from '../../../components/MonthPicker';
import SalarySheets from '../../../components/SalarySheets';
import { SERIES } from '../../../components/charts';
import { BarList, Card, LoadError, PageHeader, PageLoading, Segmented, Stat, Stats } from '../../../components/ui';

const EXPENSES = ['software', 'office', 'salary', 'marketing', 'internet', 'equipment', 'tax', 'travel', 'utilities', 'rent', 'maintenance', 'interest', 'other'];

// How the income was used: every part is drawn to the same scale as the income above it.
function PeriodBars({ parts, money }) {
  const max = Math.max(...parts.map((p) => Math.abs(p.value)), 1);
  return (
    <ul className="space-y-5">
      {parts.map((p) => (
        <li key={p.label} className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-[160px_1fr_auto]">
          <span className="text-ink-2">{p.label}</span>
          <span className="order-last h-6 rounded bg-ink/5 sm:order-none"><span className="block h-full rounded" style={{ width: `${(Math.abs(p.value) / max) * 100}%`, background: p.color }} /></span>
          <span className="font-medium sm:min-w-[120px] sm:text-right">{money.show(p.value, 'PKR')}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const [filters, setFilters] = useState({ periodType: 'monthly', month: thisMonth(), year: thisMonth().slice(0, 4), platform: '', projectStatus: '', expenseCategory: '' });
  const [data, setData] = useState(null);
  const [runs, setRuns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const money = useMoney(data?.filters?.exchangeRate);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));

  const wanted = useRef();
  const load = useCallback(async () => {
    wanted.current = filters;
    if (filters.periodType === 'annual' && !/^20\d{2}$/.test(filters.year)) return;
    setBusy(true);
    setFailed(false);
    try {
      const params = { ...filters };
      if (filters.periodType !== 'monthly') delete params.month;
      if (filters.periodType !== 'annual') delete params.year;
      const year = filters.periodType === 'monthly' ? filters.month.slice(0, 4) : filters.year;
      const [report, sheets] = await Promise.all([reportsAPI.enterprise(params), showSalaries ? payrollRunsAPI.list({ year }) : { data: { data: [] } }]);
      if (wanted.current !== filters) return;
      setData(report.data.data);
      setRuns(sheets.data.data || []);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [filters, showSalaries]);
  useEffect(() => {
    load();
  }, [load]);

  const profitLabel = showSalaries ? 'Profit' : 'Profit before salaries';
  const totals = data?.totals || {};
  const period = { weekly: 'This week', monthly: formatMonth(filters.month), annual: filters.year }[filters.periodType];
  const exportPage = usePageExport();
  const download = () =>
    exportPage('the report', `instech-erp-report-${filters.periodType === 'monthly' ? filters.month : filters.periodType === 'annual' ? filters.year : 'week'}.csv`, [
      ['Period', 'Income (PKR)', 'Expenses (PKR)', ...(showSalaries ? ['Payroll (PKR)'] : []), `${profitLabel} (PKR)`, 'Hours'],
      ...(data?.timeline || []).map((r) => [r.period, Math.round(r.incomePKR || 0), Math.round(r.expensesPKR || 0), ...(showSalaries ? [Math.round(r.payrollPKR || 0)] : []), Math.round(r.profitPKR || 0), r.hours || 0]),
    ]);

  return (
    <>
      <PageHeader title="Reports" description="Income, spending and hours for any week, month or year" actions={<button type="button" disabled={!data?.timeline?.length} onClick={download} className="btn-secondary"><Download size={16} strokeWidth={1.5} /> Download CSV</button>} />
      <div className="filters mb-6">
        <Segmented label="Period" value={filters.periodType} onChange={(periodType) => set({ periodType })} items={[['weekly', 'This week'], ['monthly', 'Month'], ['annual', 'Year']]} />
        {filters.periodType === 'monthly' && <MonthPicker value={filters.month} onChange={(month) => set({ month })} />}
        {filters.periodType === 'annual' && <input type="number" aria-label="Year" min="2000" max="2099" value={filters.year} onChange={(e) => set({ year: e.target.value })} className="input h-9 w-28" />}
      </div>
      {failed ? (
        <LoadError what="the report" onRetry={load} />
      ) : !data ? (
        <PageLoading />
      ) : (
        <div className={`space-y-6 transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
          <Stats>
            <Stat label="Income" value={money.show(totals.incomePKR, 'PKR', { round: true })} note="After platform fees" />
            <Stat label={showSalaries ? 'Spent, with payroll' : 'Spent on expenses'} value={money.show((totals.expensesPKR || 0) + (totals.payrollPKR || 0), 'PKR', { round: true })} />
            <Stat label={profitLabel} value={money.show(totals.profitPKR, 'PKR', { round: true })} tone={totals.profitPKR < 0 ? 'bad' : undefined} note={showSalaries && filters.periodType === 'monthly' && !totals.payrollPKR ? 'Salaries of this month are not paid yet' : undefined} />
            <Stat label="Hours logged" value={(totals.hours || 0).toFixed(1)} note={plural(totals.taskUpdates || 0, 'task update')} />
          </Stats>
          <Card title={`How ${period === 'This week' ? 'this week' : period} adds up`} description="Counts money that has moved; pending items are left out">
            <PeriodBars
              money={money}
              parts={[
                { label: 'Income', value: totals.incomePKR || 0, color: SERIES.income },
                { label: 'Expenses', value: totals.expensesPKR || 0, color: SERIES.expenses },
                ...(showSalaries ? [{ label: 'Payroll', value: totals.payrollPKR || 0, color: SERIES.payroll }] : []),
                { label: totals.profitPKR < 0 ? 'Loss' : profitLabel, value: totals.profitPKR || 0, color: totals.profitPKR < 0 ? '#CF5B49' : '#1FA97A' },
              ]}
            />
          </Card>
          <div className={`grid gap-6 ${showSalaries ? 'xl:grid-cols-3' : 'xl:grid-cols-2'}`}>
            <Card
              title="Expenses"
              action={
                <select aria-label="Expense category" className="input h-9 w-auto" value={filters.expenseCategory} onChange={(e) => set({ expenseCategory: e.target.value })}>
                  <option value="">All categories</option>
                  {EXPENSES.filter((c) => showSalaries || c !== 'salary').map((c) => <option key={c} value={c}>{sentence(c)}</option>)}
                </select>
              }
            >
              <BarList rows={(data.expenseByCategory || []).map((r) => ({ label: sentence(r.category), value: r.amountPKR }))} format={(v) => money.short(v)} empty="No expenses in this period" />
              {filters.expenseCategory && <p className="mt-4 text-[13px] text-ink-3">The totals above only count this category too.</p>}
            </Card>
            {showSalaries && <Card title="Payroll by department"><BarList rows={(data.payrollByDepartment || []).map((r) => ({ label: r.department, value: r.amountPKR }))} format={(v) => money.short(v)} empty="No salaries paid in this period" /></Card>}
            <Card
              title="Project health"
              description={plural((data.projects || []).length, 'project')}
            >
              <div className="mb-5 grid grid-cols-2 gap-2">
                <select aria-label="Platform" className="input" value={filters.platform} onChange={(e) => set({ platform: e.target.value })}><option value="">All platforms</option>{PLATFORMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <select aria-label="Project status" className="input" value={filters.projectStatus} onChange={(e) => set({ projectStatus: e.target.value })}><option value="">Any status</option>{PROJECT_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </div>
              <BarList rows={[...(data.projectHealth || [])].sort((a, b) => b.count - a.count).map((r) => ({ label: labelOf(HEALTH_NAMES, r.status), value: r.count }))} format={(v) => v} empty="No projects match" />
            </Card>
          </div>
          {showSalaries && <Card title="Salary sheets" description="Sent for approval this year" flush><SalarySheets runs={runs} money={money} onChanged={load} /></Card>}
        </div>
      )}
    </>
  );
}
