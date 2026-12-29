'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { expensesAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useMoney } from '../../../hooks/useMoney';
import { canSeeSalaries } from '../../../lib/roles';
import { formatMonth, sentence } from '../../../lib/people';
import ExpensesPanel from '../../../components/ExpensesPanel';
import { MonthlyBars, SERIES } from '../../../components/charts';
import { BarList, Card, Empty, Stat, Stats } from '../../../components/ui';

export default function FinancePage() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const [stats, setStats] = useState(null);
  const money = useMoney(stats?.exchangeRate);
  // The list below still works if only the totals fail, so this stays quiet.
  const load = useCallback(() => expensesAPI.stats().then((res) => setStats(res.data.data)).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  const months = (stats?.monthlyExpenses || []).map((r) => ({ name: formatMonth(r.month, 'short'), expenses: r.amount }));

  return (
    <ExpensesPanel onChanged={load} description="What the company spends, and on what">
      {stats && (
        <>
          <Stats columns={showSalaries ? 4 : 2}>
            <Stat label="Paid expenses" value={money.show(stats.totalExpenses, 'PKR', { round: true })} note="All time" />
            <Stat label="Expenses still to pay" value={money.show(stats.pendingExpenses, 'PKR', { round: true })} />
            {showSalaries && <Stat label="Paid salaries" value={money.show(stats.totalPayroll, 'PKR', { round: true })} note={<Link href="/hr?tab=payroll" className="link relative">Open payroll</Link>} />}
            {showSalaries && <Stat label="Salaries still to pay" value={money.show(stats.pendingPayroll, 'PKR', { round: true })} />}
          </Stats>
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <Card title="Spending by month" className="xl:col-span-2">
              {months.length ? <MonthlyBars label="Expenses by month" data={months} height={240} axis={(v) => money.axis(v)} format={(v) => money.short(v)} series={[{ key: 'expenses', name: 'Expenses', color: SERIES.expenses }]} /> : <Empty title="No spending yet">Your months will line up here.</Empty>}
            </Card>
            <Card title="Where it goes"><BarList rows={(stats.categoryBreakdown || []).map((c) => ({ label: sentence(c.category), value: c.amount }))} format={(v) => money.short(v)} /></Card>
          </div>
        </>
      )}
    </ExpensesPanel>
  );
}
