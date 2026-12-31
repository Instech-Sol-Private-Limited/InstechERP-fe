'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { founderAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { STATES, withUnit } from '../../lib/founder';
import { formatDay } from '../../lib/people';
import RecordForm from '../RecordForm';
import { Badge, Card, LoadError, PageHeader, PageLoading } from '../ui';
import Analysis from './Analysis';

const ORDER = ['bad', 'watch', 'good', 'unknown'];
const GROUPS = ['money', 'clients', 'work', 'people'];

export function Before({ signal: s }) {
  if (s.before === null) return null;
  const when = s.beforeOn ? `on ${formatDay(s.beforeOn)}` : 'before';
  if (s.trend === 'same') return <span className="text-ink-3">Same as {when}</span>;
  const Arrow = s.value > s.before ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 text-ink-3">
      {s.trend && <Arrow size={14} strokeWidth={2} className={s.trend === 'better' ? 'text-brand' : 'text-bad'} aria-label={s.trend === 'better' ? 'Better' : 'Worse'} />}
      {withUnit(s.before, s.unit)} {when}
    </span>
  );
}

function Signal({ signal: s, onTarget }) {
  const [tone, text] = STATES[s.state];
  return (
    <li className="px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href={s.href} className="font-medium underline-offset-4 hover:underline">{s.label}</Link>
          <p className="text-[13px] text-ink-3">{s.about}</p>
        </div>
        <Badge tone={tone} dot>{text}</Badge>
      </div>
      {s.value === null ? (
        <p className="mt-2 text-ink-2">{s.missing}{s.fix && <>. <Link href={s.fix} className="link">Go there</Link></>}</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-[13px]">
          <span className="text-[20px] font-semibold leading-7 tracking-[-.02em]">{withUnit(s.value, s.unit)}</span>
          {s.name && <span className="font-medium text-ink-2">{s.name}</span>}
          <Before signal={s} />
          <button type="button" onClick={onTarget} className="link ml-auto">{s.target === null ? 'Set a target' : `Target: ${s.better === 'lower' ? 'at most' : 'at least'} ${withUnit(s.target, s.unit)}`}</button>
        </div>
      )}
    </li>
  );
}

export default function HealthPanel() {
  const { data, failed, load } = useRecords(founderAPI.health);
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="the company's health" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { counts } = data;
  const known = counts.good + counts.watch + counts.bad;
  return (
    <>
      <PageHeader title="Company health" description={known ? `${counts.good} of ${known} figures are good${counts.bad ? `, ${counts.bad} ${counts.bad === 1 ? 'needs' : 'need'} action` : ''}` : 'The figures appear once there are payments, projects and people in the ERP'} />
      {editing && (
        <RecordForm
          title={editing.label}
          description={editing.about}
          submitLabel="Save target"
          initial={{ value: editing.target ?? '' }}
          sections={[{ fields: [{ name: 'value', label: `${editing.better === 'lower' ? 'At most' : 'At least'} (${editing.unit})`, type: 'number', min: undefined, wide: true, optional: true, hint: editing.standard === null ? 'Leave it empty to compare with the period before' : `Leave it empty for the usual ${withUnit(editing.standard, editing.unit)}` }] }]}
          onSave={async ({ value }) => { await founderAPI.target({ key: editing.key, value }); toast.success('Target saved'); load(); }}
          onClose={() => setEditing(null)}
        />
      )}
      <div className="space-y-6">
        <Analysis />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {GROUPS.map((group) => {
            const rows = data.signals.filter((s) => s.group === group).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
            return (
              <Card key={group} title={rows[0].groupLabel} flush>
                <ul className="divide-y divide-line">{rows.map((s) => <Signal key={s.key} signal={s} onTarget={() => setEditing(s)} />)}</ul>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
