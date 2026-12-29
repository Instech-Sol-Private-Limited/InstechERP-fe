'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { hrAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { ROLE_LABELS } from '../../lib/nav';
import { formatMonth, plural, shortDate } from '../../lib/people';
import RecordForm from '../RecordForm';
import { Badge, Blocks, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person } from '../ui';

const withUnit = (value, unit) => (unit === '%' ? `${value}%` : `${value} ${unit}`);

export default function HrKpisPanel() {
  const { data, failed, load } = useRecords(hrAPI.figures);
  const [editing, setEditing] = useState(false);
  if (failed) return <LoadError what="the HR KPIs" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { figures, teams } = data;
  return (
    <>
      {editing && (
        <RecordForm
          title="Targets for HR"
          description="Leave a target empty if you do not want one"
          submitLabel="Save targets"
          initial={Object.fromEntries(figures.map((f) => [f.key, f.target ?? '']))}
          onClose={() => setEditing(false)}
          onSave={async (form) => { await hrAPI.saveTargets(form); toast.success('Targets saved'); load(); }}
          sections={[{ fields: figures.map((f) => ({ name: f.key, label: `${f.label} (${f.unit})`, type: 'number', max: f.unit === '%' ? 100 : undefined, optional: true, wide: true, hint: `${f.better === 'lower' ? 'At most' : 'At least'}. ${f.about}` })) }]}
        />
      )}
      <PageHeader title="HR KPIs" description={`Worked out from the ERP, ${shortDate(data.from)} until today`} actions={<button type="button" onClick={() => setEditing(true)} className="btn-secondary">Set targets</button>} />
      <div className="space-y-6">
        <Card flush>
          <DataTable
            label="HR KPIs"
            rowKey={(f) => f.key}
            rows={figures}
            columns={[
              { label: 'KPI', cell: (f) => <span><span className="font-medium">{f.label}</span><span className="block text-[13px] text-ink-3">{f.about}</span></span> },
              { label: 'Now', right: true, cell: (f) => (f.value === null ? <span className="text-ink-3">No data yet</span> : <span className="text-lg font-medium text-ink">{withUnit(f.value, f.unit)}</span>) },
              { label: 'Target', right: true, cell: (f) => (f.target === null ? '—' : `${f.better === 'lower' ? 'At most' : 'At least'} ${withUnit(f.target, f.unit)}`) },
              { label: 'Result', cell: (f) => (f.met === null ? <span className="text-ink-3">{f.value === null ? '—' : 'No target set'}</span> : <Badge tone={f.met ? 'good' : 'bad'} dot>{f.met ? 'On target' : 'Off target'}</Badge>) },
            ]}
          />
          {data.undated > 0 && <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">{plural(data.undated, 'former employee')} without a last working day {data.undated === 1 ? 'is' : 'are'} not counted in turnover. People who leave through Offboarding always are.</p>}
        </Card>
        <Card title="KPIs and reviews in every team" description={`Reviews for ${formatMonth(data.lastMonth)}. Managers set the KPIs and write the reviews; HR makes sure it happens`} action={<Link href="/dashboard/team" className="link">Team performance</Link>} flush>
          <DataTable
            label="Teams"
            rows={teams}
            columns={[
              { label: 'Manager', cell: (t) => <Person name={t.name} detail={ROLE_LABELS[t.role]} /> },
              { label: 'People', right: true, cell: (t) => t.people },
              { label: 'KPIs set', cell: (t) => (t.kpis ? <Badge tone="good" dot>{plural(t.kpis, 'KPI')}</Badge> : <Badge tone="warn" dot>None yet</Badge>) },
              { label: 'Reviews done', cell: (t) => (t.toReview ? <span className="flex items-center gap-3"><Blocks value={Math.round((t.reviewed / t.toReview) * 100)} label="Reviews done" /><span className="text-[13px] text-ink-3">{t.reviewed} of {t.toReview}</span></span> : <span className="text-ink-3">Nobody to review</span>) },
            ]}
            empty={<Empty title="No teams yet">Edit an employee and choose their manager.</Empty>}
          />
          {data.withoutManager > 0 && <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">{plural(data.withoutManager, 'employee')} {data.withoutManager === 1 ? 'has' : 'have'} no manager, so nobody reviews them.</p>}
        </Card>
      </div>
    </>
  );
}
