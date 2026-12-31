'use client';

import { ExternalLink } from 'lucide-react';
import { WORK } from '../../lib/designations';
import { TASK_KINDS, dayText, hoursText, isLate } from '../../lib/delivery';
import { PRIORITIES, labelOf } from '../../lib/projects';
import { Avatar, Badge } from '../ui';
import MoveMenu from './MoveMenu';

export default function TaskCard({ task: t, project, today, busy, hidden, canMove, menu, onGrab, onOpen, onAccept, onReturn, onTake }) {
  const late = isLate(t, today);
  const urgent = ['high', 'urgent'].includes(t.priority);
  const name = t.assignee?.employeeName;
  return (
    <li
      data-card={t._id}
      onPointerDown={canMove ? (e) => onGrab(e, t._id) : undefined}
      onDragStart={(e) => e.preventDefault()}
      style={hidden ? { display: 'none' } : { WebkitTouchCallout: 'none' }}
      className={`card relative select-none p-3.5 transition-colors hover:border-line-2 ${canMove ? '[@media(hover:hover)]:cursor-grab' : ''}`}
    >
      {(project || t.kind !== 'task' || urgent) && (
        <div className={`mb-1.5 flex flex-wrap items-center gap-1.5 ${menu.length ? 'pr-8' : ''}`}>
          {project && <span className="max-w-full truncate text-[13px] text-ink-3">{project}</span>}
          {t.kind !== 'task' && <Badge tone={t.kind === 'bug' ? 'bad' : 'info'}>{labelOf(TASK_KINDS, t.kind)}</Badge>}
          {urgent && <Badge tone="warn">{labelOf(PRIORITIES, t.priority)}</Badge>}
        </div>
      )}
      <button type="button" onClick={onOpen} className={`stretch block w-full cursor-[inherit] break-words text-left font-medium ${menu.length && !(project || t.kind !== 'task' || urgent) ? 'pr-8' : ''}`}>{t.title}</button>
      {menu.length > 0 && <MoveMenu name={t.title} items={menu} className="absolute right-1.5 top-1.5" />}
      {t.blocked && <p className="mt-2 break-words rounded-lg bg-warn-tint px-2.5 py-1.5 text-[13px] text-warn">Waiting for: {t.blocked}</p>}
      <div className="mt-2 flex items-end justify-between gap-3 text-[13px] text-ink-3">
        <p className="min-w-0">
          {[
            t.due && <span key="due" className={late ? 'font-medium text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span>,
            t.estimateHours > 0 && <span key="hours" className={t.hours > t.estimateHours ? 'text-warn' : ''}>{t.hours > 0 ? `${hoursText(t.hours)} of ` : ''}{hoursText(t.estimateHours)}</span>,
            !t.estimateHours && t.hours > 0 && <span key="spent">{hoursText(t.hours)} logged</span>,
            t.work && <span key="work">{labelOf(WORK, t.work)}</span>,
          ].filter(Boolean).flatMap((part, i) => (i ? [', ', part] : [part]))}
        </p>
        {name ? <span title={name} className="flex shrink-0"><Avatar name={name} className="h-7 w-7 rounded-md text-[11px]" /><span className="sr-only">{name}</span></span> : <span className="shrink-0">Nobody yet</span>}
      </div>
      {t.link && <a href={t.link} target="_blank" rel="noreferrer" data-still className="link relative z-[1] mt-1.5 inline-flex items-center gap-1 text-[13px]">Open the work <ExternalLink size={14} strokeWidth={1.5} /></a>}
      {onTake && <div data-still className="relative z-[1] mt-2.5"><button type="button" disabled={busy} onClick={onTake} className="btn-secondary btn-sm">Take it</button></div>}
      {onAccept && (
        <div data-still className="relative z-[1] mt-2.5 flex gap-2">
          <button type="button" disabled={busy} onClick={onAccept} className="btn-primary btn-sm">Accept</button>
          <button type="button" disabled={busy} onClick={onReturn} className="btn-secondary btn-sm">Send back</button>
        </div>
      )}
    </li>
  );
}
