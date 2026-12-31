'use client';

import { Fragment } from 'react';
import { journeysAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { formatDay, localToday } from '../../lib/people';
import OpenWork from './OpenWork';
import { Badge, Card, LoadError, Loading } from '../ui';

export function DueBadge({ step }) {
  if (step.doneAt) return <Badge tone="good" dot>Done</Badge>;
  const today = localToday();
  return <Badge tone={step.due < today ? 'bad' : step.due === today ? 'warn' : 'plain'} dot={step.due <= today}>{step.due < today ? 'Overdue, ' : step.due === today ? 'Today, ' : ''}{formatDay(step.due)}</Badge>;
}

// The steps the signed-in person has to do. `quiet` shows nothing until there are some.
export default function MySteps({ empty = null, quiet = false }) {
  const { user } = useAuth();
  const { data, failed, busy, load, run } = useRecords(journeysAPI.mine);
  if (failed) return quiet ? null : <LoadError what="your steps" onRetry={load} />;
  if (!data) return quiet ? null : <Card flush><Loading /></Card>;
  const lists = data.filter((j) => !quiet || j.steps.some((s) => !s.doneAt));
  if (!lists.length) return empty;
  return (
    <div className="space-y-6">
      {lists.map((j) => {
        const own = user?.employee === j.employee._id;
        const title = own ? (j.kind === 'onboarding' ? 'Welcome! Your first steps' : 'Before you leave') : `${j.employee.employeeName} ${j.kind === 'onboarding' ? 'is joining' : 'is leaving'}`;
        return (
          <Fragment key={j._id}>
            {j.steps.length > 0 && (
              <Card title={title} description={`${j.kind === 'onboarding' ? 'First day' : 'Last working day'} ${formatDay(j.date)}`} flush>
                <ul className="divide-y divide-line border-t border-line">
                  {j.steps.map((s) => (
                    <li key={s._id}>
                      <label className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3">
                        <input type="checkbox" className="h-4 w-4 shrink-0" checked={!!s.doneAt} disabled={busy} onChange={(e) => run(() => journeysAPI.updateStep(j._id, s._id, { done: e.target.checked }))} />
                        <span className={`min-w-0 flex-1 basis-48 break-words ${s.doneAt ? 'text-ink-3' : ''}`}>{s.title}{s.bySystem && <span className="block text-[13px] text-ink-3">Ticked by itself</span>}{s.note && <span className="block text-[13px] text-ink-3">{s.note}</span>}</span>
                        <DueBadge step={s} />
                      </label>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {j.handsOver && <OpenWork journey={j} />}
          </Fragment>
        );
      })}
    </div>
  );
}
