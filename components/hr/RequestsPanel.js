'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { payrollRunsAPI, settingsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useMoney } from '../../hooks/useMoney';
import { hasFullAccess } from '../../lib/roles';
import SalarySheets from '../SalarySheets';
import { Card, LoadError, Loading, PageHeader } from '../ui';

export default function RequestsPanel() {
  const { user } = useAuth();
  const [runs, setRuns] = useState(null);
  const [failed, setFailed] = useState(false);
  const [rate, setRate] = useState();
  const money = useMoney(rate);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRuns((await payrollRunsAPI.list()).data.data || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
    settingsAPI.currency().then((res) => setRate(res.data.data?.usdToPkrRate)).catch(() => {});
  }, [load]);

  return (
    <>
      <PageHeader
        title="Salary approvals"
        description={hasFullAccess(user) ? 'Check each month, then approve it or ask for changes' : 'Months sent to the Operations Manager, and what they decided'}
        actions={<Link href="/hr?tab=payroll" className="btn-secondary">Open payroll</Link>}
      />
      {failed ? <LoadError what="salary approvals" onRetry={load} /> : <Card flush>{runs ? <SalarySheets runs={runs} money={money} onChanged={load} /> : <Loading />}</Card>}
    </>
  );
}
