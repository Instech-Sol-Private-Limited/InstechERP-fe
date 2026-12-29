'use client';

import RecordForm from './RecordForm';
import { Badge, DataTable } from './ui';

const withUnit = (value, unit) => (unit === '%' ? `${value}%` : `${value} ${unit}`);
const bound = (f) => (f.better === 'lower' ? 'At most' : 'At least');

// The figures of a department against its targets.
export function KpiTable({ label, figures }) {
  return (
    <DataTable
      label={label}
      rowKey={(f) => f.key}
      rows={figures}
      columns={[
        { label: 'KPI', cell: (f) => <span><span className="font-medium">{f.label}</span><span className="block text-[13px] text-ink-3">{f.about}</span></span> },
        { label: 'Now', right: true, cell: (f) => (f.value === null ? <span className="text-ink-3">No data yet</span> : <span className="text-lg font-medium text-ink">{withUnit(f.value, f.unit)}</span>) },
        { label: 'Target', right: true, cell: (f) => (f.target === null ? '—' : `${bound(f)} ${withUnit(f.target, f.unit)}`) },
        { label: 'Result', cell: (f) => (f.met === null ? <span className="text-ink-3">{f.value === null ? '—' : 'No target set'}</span> : <Badge tone={f.met ? 'good' : 'bad'} dot>{f.met ? 'On target' : 'Off target'}</Badge>) },
      ]}
    />
  );
}

export function TargetsForm({ title, figures, onClose, onSave }) {
  return (
    <RecordForm
      title={title}
      description="Leave a target empty if you do not want one"
      submitLabel="Save targets"
      initial={Object.fromEntries(figures.map((f) => [f.key, f.target ?? '']))}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: figures.map((f) => ({ name: f.key, label: `${f.label} (${f.unit})`, type: 'number', max: f.unit === '%' ? 100 : undefined, optional: true, wide: true, hint: `${bound(f)}. ${f.about}` })) }]}
    />
  );
}
