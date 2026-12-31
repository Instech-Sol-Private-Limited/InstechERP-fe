'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { TASK_KINDS, dayText, hoursText, isLate } from '../../lib/delivery';
import { PRIORITIES, labelOf } from '../../lib/projects';
import SidePanel from '../SidePanel';
import { Person, StatusBadge } from '../ui';

// What a developer sees of a task. Everything they can do with their own ones is on My work.
export default function TaskPanel({ task: t, project, today, onTake, onClose }) {
  const facts = [
    ['Project', project.name],
    ['Milestone', project.milestones.find((m) => m._id === t.milestone)?.title],
    ['Due', t.due && <span className={isLate(t, today) ? 'text-bad' : ''}>{dayText(t.due)}</span>],
    ['Estimate', t.estimateHours && `${t.mine && t.hours > 0 ? `${hoursText(t.hours)} of ` : ''}${hoursText(t.estimateHours)}`],
    ['Priority', labelOf(PRIORITIES, t.priority)],
    ['Kind', t.kind !== 'task' && labelOf(TASK_KINDS, t.kind)],
  ].filter(([, value]) => value);
  return (
    <SidePanel
      title={t.title}
      onClose={onClose}
      footer={t.mine && t.status !== 'done' ? <Link href={`/portal?tab=work&task=${t._id}`} className="btn-primary">Log time or say you are stuck</Link> : t.canTake ? (leave) => <button type="button" onClick={() => { leave(); onTake(); }} className="btn-primary">Take it</button> : undefined}
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">{t.assignee ? <Person name={t.assignee.employeeName} /> : <p className="text-ink-3">Nobody has this task yet</p>}<StatusBadge status={t.status} /></div>
        {t.mine && t.checkNote && t.status !== 'done' && <p className="break-words rounded-lg bg-warn-tint px-3 py-2 text-warn">Please change: {t.checkNote}</p>}
        {t.blocked && <p className="break-words rounded-lg bg-warn-tint px-3 py-2 text-warn">Waiting for: {t.blocked}</p>}
        {t.details && <p className="whitespace-pre-line break-words text-ink-2">{t.details}</p>}
        {t.link && <a href={t.link} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">Open the work <ExternalLink size={14} strokeWidth={1.5} /></a>}
        <dl className="grid grid-cols-2 gap-4 border-t border-line pt-5">{facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
      </div>
    </SidePanel>
  );
}
