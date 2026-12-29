'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { developmentAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { shortDate } from '../../lib/people';
import { KpiTable, TargetsForm } from '../KpiTable';
import { Card, LoadError, PageHeader, PageLoading } from '../ui';

export default function KpisPanel() {
  const { data, failed, load } = useRecords(developmentAPI.figures);
  const [editing, setEditing] = useState(false);
  if (failed) return <LoadError what="the development KPIs" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      {editing && <TargetsForm title="Targets for development" figures={data.figures} onClose={() => setEditing(false)} onSave={async (form) => { await developmentAPI.saveTargets(form); toast.success('Targets saved'); load(); }} />}
      <PageHeader title="Development KPIs" description={`Worked out from the ERP, ${shortDate(data.from)} until today`} actions={data.canSetTargets && <button type="button" onClick={() => setEditing(true)} className="btn-secondary">Set targets</button>} />
      <Card flush>
        <KpiTable label="Development KPIs" figures={data.figures} />
        <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">These describe how the team works together, not how good one person is. For one person, choose KPIs such as code reviews answered on time under <Link href="/dashboard/team" className="link">Team performance</Link>.</p>
      </Card>
    </>
  );
}
