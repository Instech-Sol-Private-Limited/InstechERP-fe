'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { boardAPI, projectTasksAPI } from '../../lib/api';
import { TASK_KINDS, TASK_STATUSES, dayText, hoursText, isLate } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { plural } from '../../lib/people';
import { Avatar, Badge, Card, Empty } from '../ui';
import { DOTS } from './Columns';
import MoveMenu from './MoveMenu';
import QuickAdd from './QuickAdd';
import { useDrag, withGap } from './useDrag';

const LIST = 'list'; // what is in no sprint

function Row({ task: t, today, manages, hidden, menu, onGrab, onOpen }) {
  const late = isLate(t, today);
  const name = t.assignee?.employeeName;
  return (
    <li data-card={t._id} onPointerDown={manages ? (e) => onGrab(e, t._id) : undefined} onDragStart={(e) => e.preventDefault()} style={hidden ? { display: 'none' } : { WebkitTouchCallout: 'none' }} className={`relative flex select-none items-center gap-3 rounded-lg border border-line bg-surface py-1.5 pl-3 pr-1.5 transition-colors hover:border-line-2 ${manages ? '[@media(hover:hover)]:cursor-grab' : 'min-h-[48px]'}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${DOTS[t.status]}`} title={labelOf(TASK_STATUSES, t.status)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(t)} className="stretch cursor-[inherit] break-words text-left font-medium">{t.title}</button>
        <p className="text-[13px] text-ink-3">{labelOf(TASK_STATUSES, t.status)}{t.due && <>, <span className={late ? 'font-medium text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span></>}{t.blocked && <span className="text-warn">, waiting for: {t.blocked}</span>}</p>
      </div>
      {t.kind !== 'task' && <span className="max-sm:hidden"><Badge tone={t.kind === 'bug' ? 'bad' : 'info'}>{labelOf(TASK_KINDS, t.kind)}</Badge></span>}
      <span className="w-14 shrink-0 text-right text-[13px] text-ink-2 max-sm:hidden">{t.estimateHours ? hoursText(t.estimateHours) : <span className="text-ink-3">No hours</span>}</span>
      {name ? <span title={name} className="flex shrink-0"><Avatar name={name} className="h-7 w-7 rounded-md text-[11px]" /><span className="sr-only">{name}</span></span> : <span className="h-7 w-7 shrink-0 rounded-md border border-dashed border-line-2" title="Nobody yet"><span className="sr-only">Nobody yet</span></span>}
      {menu && <MoveMenu name={t.title} items={menu} className="relative" />}
    </li>
  );
}

// Fills the sprints of one project from its list of tasks.
export default function SprintPlan({ project, tasks, sprints, today, manages, busy, run, onMove, onOpen, onEdit, onFinish, onDragging }) {
  const [all, setAll] = useState(false);
  const open = sprints.filter((s) => s.status !== 'done').sort((a, b) => (b.status === 'active') - (a.status === 'active') || a.startOn.localeCompare(b.startOn));
  const past = sprints.filter((s) => s.status === 'done').reverse();
  const running = open.find((s) => s.status === 'active');
  const zoneOf = (t) => (open.some((s) => s._id === t.sprint) ? t.sprint : LIST);
  const inZone = (zone) => tasks.filter((t) => zoneOf(t) === zone && (zone !== LIST || t.status !== 'done'));
  const taskOf = (id) => tasks.find((t) => t._id === id);
  const [drag, grab, root] = useDrag({
    allows: () => manages,
    onDrop: (id, { zone, above, below }) => {
      const t = taskOf(id);
      if (!t) return;
      const was = zoneOf(t);
      if (was === zone) {
        const own = inZone(zone);
        const at = own.indexOf(t);
        if ((own[at - 1]?._id || null) === above && (own[at + 1]?._id || null) === below) return;
      }
      onMove(t, { above, below, ...(was !== zone && { sprint: zone === LIST ? null : zone }) });
    },
  });
  onDragging?.(!!drag);

  const list = (zone, empty) => {
    const rows = inZone(zone);
    const here = drag?.zone === zone;
    const menuOf = (t) => {
      const at = rows.indexOf(t);
      return [
        { title: 'Move to' },
        ...[...open.map((s) => [s._id, s.name]), [LIST, 'Not in a sprint']].filter(([key]) => key !== zone).map(([key, label]) => ({ label, onSelect: () => onMove(t, { sprint: key === LIST ? null : key }) })),
        ...(at > 0 ? [{ label: 'Up', onSelect: () => onMove(t, { above: rows[at - 2]?._id, below: rows[at - 1]._id }) }, { label: 'To the top', onSelect: () => onMove(t, { below: rows[0]._id }) }] : []),
        ...(at < rows.length - 1 ? [{ label: 'Down', onSelect: () => onMove(t, { above: rows[at + 1]._id, below: rows[at + 2]?._id }) }] : []),
      ];
    };
    return (
      <div data-zone={zone} className={`p-2.5 transition-colors duration-150 ${here ? 'bg-brand-tint' : ''}`}>
        <ul className="space-y-1.5">{withGap(rows, drag, zone, (t) => <Row key={t._id} task={t} today={today} manages={manages} hidden={drag?.id === t._id} menu={manages && menuOf(t)} onGrab={grab} onOpen={onOpen} />)}</ul>
        {!rows.length && !here && <p className="px-2 py-4 text-ink-3">{empty}</p>}
        {manages && <QuickAdd onAdd={(title) => run(() => projectTasksAPI.create({ title, project, sprint: zone === LIST ? null : zone }))} />}
      </div>
    );
  };
  const effort = (rows) => {
    const without = rows.filter((t) => !t.estimateHours).length;
    const hours = rows.reduce((s, t) => s + (t.estimateHours || 0), 0);
    return [plural(rows.length, 'task'), hours > 0 && hoursText(hours), without > 0 && rows.length > 0 && `${without} without an estimate`].filter(Boolean).join(', ');
  };

  return (
    <div ref={root} className="relative space-y-5">
      {open.map((s) => {
        const rows = inZone(s._id);
        return (
          <Card
            key={s._id}
            title={s.name}
            description={`${dayText(s.startOn)} to ${dayText(s.endOn)}, ${effort(rows)}`}
            action={(
              <>
                {s.status === 'active' && <Badge tone="good" dot>Running</Badge>}
                {manages && <button type="button" onClick={() => onEdit(s)} className="btn-quiet btn-sm">Edit</button>}
                {manages && s.status === 'active' && <button type="button" onClick={() => onFinish(s)} className="btn-secondary btn-sm">Finish sprint</button>}
                {manages && s.status === 'planned' && !running && <button type="button" disabled={busy || !rows.length} onClick={() => run(() => boardAPI.startSprint(s._id), 'Sprint started')} className="btn-primary btn-sm">Start sprint</button>}
              </>
            )}
            flush
          >
            {s.goal && <p className="border-b border-line px-5 py-3 text-ink-2">Goal: {s.goal}</p>}
            {list(s._id, manages ? 'Drag tasks here from the list below.' : 'Nothing planned yet.')}
          </Card>
        );
      })}
      <Card
        title="Not in a sprint"
        description={`${effort(inZone(LIST))}. The most important ones go to the top.`}
        action={manages && <button type="button" onClick={() => onEdit({})} className={open.length ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}><Plus size={14} strokeWidth={1.75} /> New sprint</button>}
        flush
      >
        {list(LIST, open.length ? 'Every open task is in a sprint.' : 'No open tasks.')}
      </Card>
      {past.length > 0 && (
        <Card title="Finished sprints" flush>
          <ul className="divide-y divide-line">
            {(all ? past : past.slice(0, 5)).map((s) => (
              <li key={s._id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 py-3">
                <div className="min-w-0"><p className="font-medium">{s.name}</p><p className="text-[13px] text-ink-3">{dayText(s.startOn)} to {dayText(s.finishedOn || s.endOn)}{s.goal && `. ${s.goal}`}</p></div>
                <span className="shrink-0">{s.result.done} of {s.result.tasks} done</span>
              </li>
            ))}
          </ul>
          {!all && past.length > 5 && <button type="button" onClick={() => setAll(true)} className="btn-quiet btn-sm m-2">Show all {past.length}</button>}
        </Card>
      )}
      {!tasks.length && !open.length && !manages && <Card flush><Empty title="No tasks yet">Your project manager adds them.</Empty></Card>}
    </div>
  );
}
