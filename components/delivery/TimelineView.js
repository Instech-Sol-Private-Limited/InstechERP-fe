'use client';

import { useState } from 'react';
import { REASONS, daysBetween, dayText, firstDeadline } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { Card, Empty, Stat, Stats } from '../ui';
import TimelineForm from './TimelineForm';

const line = (t) => {
  if (t.what === 'revision') return t.milestone ? `Revision of ${t.milestone}` : 'Revision of the project';
  const name = t.what === 'milestone' ? t.milestone : 'Deadline';
  if (!t.from || !t.to) return t.to ? `${name}: ${dayText(t.to)}` : `The deadline of ${dayText(t.from)} was taken away`;
  const days = daysBetween(t.from, t.to);
  return `${name}: ${dayText(t.from)} to ${dayText(t.to)}, ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ${days > 0 ? 'later' : 'earlier'}`;
};
const why = (t) => t.what !== 'milestone' && t.reason !== 'first' && `${labelOf(REASONS, t.reason)}${t.what === 'deadline' && t.milestone ? ` on ${t.milestone}` : ''}`;

// Every change of the dates and every revision, newest first.
export default function TimelineView({ id, data, run }) {
  const [changing, setChanging] = useState(false);
  const { plan, project } = data;
  const all = plan.timeline || [];
  const first = firstDeadline(data);
  const moved = first && project.deadline ? daysBetween(first, project.deadline) : 0;
  const revisions = all.filter((t) => t.reason === 'revision').length;
  const button = project.status === 'active' && <button type="button" onClick={() => setChanging(true)} className="btn-primary btn-sm">{project.deadline ? 'Change the timeline' : 'Set the deadline'}</button>;
  return (
    <>
      {changing && <TimelineForm id={id} data={data} run={run} onClose={() => setChanging(false)} />}
      <Stats columns={3}>
        <Stat label="First deadline" value={first ? dayText(first) : 'Not set'} />
        <Stat label="Deadline now" value={project.deadline ? dayText(project.deadline) : 'Not set'} note={moved ? `${Math.abs(moved)} days ${moved > 0 ? 'later' : 'earlier'}` : undefined} />
        <Stat label="Client revisions" value={revisions} className="col-span-2 lg:col-span-1" />
      </Stats>
      <Card title="What changed" description="BD and the project manager can both change it, and the other one is told" action={button} flush>
        {all.length ? (
          <ol className="divide-y divide-line border-t border-line">
            {[...all].reverse().map((t, i) => (
              <li key={i} className="px-5 py-3">
                <p className="break-words font-medium">{line(t)}</p>
                {t.text && <p className="whitespace-pre-wrap break-words">{t.text}</p>}
                <p className="mt-0.5 text-[13px] text-ink-3">{[why(t), t.moved > 0 && `${t.moved} ${t.moved === 1 ? 'milestone' : 'milestones'} moved along`, t.by?.name, dayText(t.day)].filter(Boolean).join(', ')}</p>
              </li>
            ))}
          </ol>
        ) : <Empty title="Nothing has changed yet">When the client asks for a revision or answers late, note it here and move the dates.</Empty>}
      </Card>
    </>
  );
}
