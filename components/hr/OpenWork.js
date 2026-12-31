'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { journeysAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { dayText } from '../../lib/delivery';
import { plural } from '../../lib/people';
import RecordForm from '../RecordForm';
import { Card } from '../ui';

// What somebody who leaves still has on their hands. Their manager gives it away in one go; HR sees how much is left.
export default function OpenWork({ journey: j }) {
  const { data, run } = useRecords(() => journeysAPI.openWork(j._id));
  const [giving, setGiving] = useState(false);
  if (!data) return null;
  const { kinds, decides } = data;
  const first = j.employee.employeeName.split(' ')[0];
  const total = kinds.reduce((n, k) => n + k.count, 0);
  return (
    <Card
      title={`What ${first} still has open`}
      description={total ? (decides ? 'Give it to others in one go. Everybody is told what they get' : `${j.employee.manager?.name || 'Their manager'} decides who gets it`) : undefined}
      action={total > 0 && decides && <button type="button" onClick={() => setGiving(true)} className="btn-primary btn-sm">Hand over</button>}
    >
      {total ? (
        <ul className="space-y-3">
          {kinds.map((k) => (
            <li key={k.key}>
              {k.rows ? (
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden"><span className="font-medium">{k.label}</span><ChevronDown size={14} strokeWidth={1.75} className="text-ink-3 transition-transform group-open:rotate-180" /><span className="ml-auto text-ink-3">{k.count}</span></summary>
                  <ul className="mt-1.5 space-y-1 border-l-2 border-line pl-3 text-[13px] text-ink-2">{k.rows.map((r, i) => <li key={i} className="break-words">{[r.title, r.detail, r.day && dayText(r.day)].filter(Boolean).join(', ')}</li>)}</ul>
                </details>
              ) : <p className="flex justify-between gap-3"><span>{k.label}</span><span className="text-ink-3">{k.count}</span></p>}
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-3">Nothing. All tasks, projects and clients are with somebody else.</p>}
      {giving && (
        <RecordForm
          title={`Hand over the work of ${j.employee.employeeName}`}
          description="Leave something empty to decide on it later"
          submitLabel="Hand over"
          initial={{}}
          onClose={() => setGiving(false)}
          onSave={(f) => run(() => journeysAPI.handOver(j._id, f), 'Handed over')}
          sections={[{ fields: kinds.map((k) => ({ name: k.key, label: `${k.label} (${k.count})`, wide: true, options: [['', k.people.length ? 'Decide later' : 'Nobody can take this over yet'], ...k.people.map((p) => [p._id, [p.name, p.detail].filter(Boolean).join(', ')])], hint: k.rows.slice(0, 3).map((r) => r.title).join(', ') + (k.count > 3 ? ` and ${plural(k.count - 3, 'more', 'more')}` : '') })) }]}
        />
      )}
    </Card>
  );
}
