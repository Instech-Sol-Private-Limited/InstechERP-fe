'use client';

import { ChevronDown, Target } from 'lucide-react';
import RecordForm from './RecordForm';
import { Badge, DataTable, Empty } from './ui';

const withUnit = (value, unit) => (unit === '%' ? `${value}%` : `${value} ${unit}`);
const bound = (f) => (f.better === 'lower' ? 'At most' : 'At least');

// The figures of a department against its targets.
export function KpiTable({ label, figures }) {
  const known = figures.filter((f) => f.value !== null);
  const later = figures.filter((f) => f.value === null);
  return (
    <>
    {!known.length && <Empty icon={Target} title="No figures yet">They are counted by themselves as soon as there is something to count.</Empty>}
    <DataTable
      label={label}
      rowKey={(f) => f.key}
      rows={known}
      columns={[
        { label: 'KPI', cell: (f) => <span><span className="font-medium">{f.label}</span><span className="block text-[13px] text-ink-3">{f.about}</span></span> },
        { label: 'Now', right: true, cell: (f) => <span className="text-lg font-medium text-ink">{withUnit(f.value, f.unit)}</span> },
        { label: 'Target', right: true, cell: (f) => (f.target === null ? '—' : `${bound(f)} ${withUnit(f.target, f.unit)}`) },
        { label: 'Result', cell: (f) => (f.met === null ? <span className="text-ink-3">No target set</span> : <Badge tone={f.met ? 'good' : 'bad'} dot>{f.met ? 'On target' : 'Off target'}</Badge>) },
      ]}
    />
    {later.length > 0 && (
      <details className="group border-t border-line">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-b-xl px-5 py-3.5 font-medium text-ink-2 transition-colors hover:bg-[#F8FAF9] hover:text-ink [&::-webkit-details-marker]:hidden"><ChevronDown size={16} strokeWidth={1.75} className="transition-transform group-open:rotate-180" aria-hidden="true" /> {later.length} without data yet</summary>
        <ul className="grid gap-x-8 gap-y-3 px-5 pb-5 pt-1 sm:grid-cols-2">
          {later.map((f) => <li key={f.key}><span className="font-medium">{f.label}</span>{f.target !== null && <span className="text-[13px] text-ink-3">, target {bound(f).toLowerCase()} {withUnit(f.target, f.unit)}</span>}<span className="block text-[13px] text-ink-3">{f.about}</span></li>)}
        </ul>
      </details>
    )}
    </>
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
