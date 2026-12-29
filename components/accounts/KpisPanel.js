'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { accountsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { shortDate } from '../../lib/people';
import { KpiTable, TargetsForm } from '../KpiTable';
import { Card, LoadError, PageHeader, PageLoading } from '../ui';

export default function KpisPanel() {
  const { data, failed, load } = useRecords(accountsAPI.figures);
  const [editing, setEditing] = useState(false);
  if (failed) return <LoadError what="the Accounts KPIs" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      {editing && <TargetsForm title="Targets for Accounts" figures={data.figures} onClose={() => setEditing(false)} onSave={async (form) => { await accountsAPI.saveTargets(form); toast.success('Targets saved'); load(); }} />}
      <PageHeader title="Accounts KPIs" description={`Worked out from the ERP, ${shortDate(data.from)} until today`} actions={<button type="button" onClick={() => setEditing(true)} className="btn-secondary">Set targets</button>} />
      <Card flush><KpiTable label="Accounts KPIs" figures={data.figures} /></Card>
    </>
  );
}
