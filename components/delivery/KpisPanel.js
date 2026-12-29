'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { deliveryAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { hoursText } from '../../lib/delivery';
import { shortDate } from '../../lib/people';
import { KpiTable, TargetsForm } from '../KpiTable';
import { Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person } from '../ui';

const percent = (n) => (n === null ? <span className="text-ink-3">—</span> : `${n}%`);

export default function KpisPanel() {
  const { data, failed, load } = useRecords(deliveryAPI.figures);
  const [editing, setEditing] = useState(false);
  if (failed) return <LoadError what="the project KPIs" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      {editing && <TargetsForm title="Targets for projects" figures={data.figures} onClose={() => setEditing(false)} onSave={async (form) => { await deliveryAPI.saveTargets(form); toast.success('Targets saved'); load(); }} />}
      <PageHeader title="Project KPIs" description={`Worked out from the ERP, ${shortDate(data.from)} until today`} actions={data.canSetTargets && <button type="button" onClick={() => setEditing(true)} className="btn-secondary">Set targets</button>} />
      <div className="space-y-6">
        <Card flush><KpiTable label="Project KPIs" figures={data.figures} /></Card>
        <Card title="By person" description="This month so far" action={<Link href="/dashboard/team" className="link">Team performance</Link>} flush>
          <DataTable
            label="By person"
            rows={data.people}
            columns={[
              { label: 'Person', cell: (p) => <Person name={p.name} detail={p.designation} /> },
              { label: 'Tasks finished', right: true, cell: (p) => p.tasksDone },
              { label: 'On time', right: true, cell: (p) => percent(p.tasksOnTime) },
              { label: 'Accepted the first time', right: true, cell: (p) => percent(p.firstTime) },
              { label: 'Hours against estimates', right: true, cell: (p) => percent(p.hoursUsed) },
              { label: 'Hours logged', right: true, cell: (p) => hoursText(p.hours) },
            ]}
            empty={<Empty title="Nobody has tasks yet">Give tasks to people, and their results show up here.</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
