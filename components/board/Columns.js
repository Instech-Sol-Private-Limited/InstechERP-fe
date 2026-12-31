'use client';

import { useState } from 'react';
import { TASK_STATUSES } from '../../lib/delivery';
import { Avatar } from '../ui';
import QuickAdd from './QuickAdd';
import TaskCard from './TaskCard';
import { useDrag, withGap } from './useDrag';

export const DOTS = { todo: 'bg-ink-3', in_progress: 'bg-info', review: 'bg-warn', done: 'bg-brand-bright' };
const SHOWN = 8; // finished tasks, before "Show all"
const NEXT = { todo: 0, in_progress: 1, review: 2, done: 3 };

// The board itself. `rows` splits it: [{ key, name, person, detail, has(task), changes }], where `changes` is what moving a card into that row does.
// Without `changes` a card can't be moved into the row from another one.
export default function Columns({ tasks, today, manages, busy, rows, limits = {}, onLimit, projectName, onMove, onOpen, onAdd, onDragging }) {
  const [allDone, setAllDone] = useState(false);
  const lanes = rows?.length ? rows : [{ key: 'all', has: () => true, changes: {} }];
  const laneOf = (key) => lanes.find((l) => l.key === key);
  const canMove = (t) => t.canMove ?? manages;
  const movable = (t) => canMove(t) || t.canTake;
  const taskOf = (id) => tasks.find((t) => t._id === id);

  // Developers hand a task in, and their project manager finishes it.
  const allowed = (t, status) => manages || (status !== 'done' && (canMove(t) || (status === 'in_progress' || status === t.status)));
  const allows = (id, zone) => {
    const [status, key] = zone.split('|');
    const t = taskOf(id);
    return !!t && allowed(t, status) && (laneOf(key).has(t) || !!laneOf(key).changes);
  };
  const drop = (id, { zone, above, below }) => {
    const [status, key] = zone.split('|');
    const t = taskOf(id);
    const lane = laneOf(key);
    const across = lane.has(t) ? {} : lane.changes;
    if (status === t.status && !Object.keys(across).length) {
      if (status === 'done' || (!above && !below) || (!canMove(t) && t.canTake)) return;
      // Put back where it was.
      const own = tasks.filter((x) => x.status === status && lane.has(x));
      const at = own.indexOf(t);
      if ((own[at - 1]?._id || null) === above && (own[at + 1]?._id || null) === below) return;
    }
    onMove(t, { status, above, below, ...across });
  };
  const [drag, grab, root] = useDrag({ onDrop: drop, allows });
  onDragging?.(!!drag);
  const held = drag && taskOf(drag.id);

  const menuOf = (t, list) => {
    if (!movable(t)) return [];
    const at = list.indexOf(t);
    const go = (above, below) => onMove(t, { status: t.status, above: above?._id, below: below?._id });
    const statuses = TASK_STATUSES.filter(([s]) => s !== t.status && allowed(t, s)).sort(([a], [b]) => NEXT[a] - NEXT[b]);
    const sorts = canMove(t) && t.status !== 'done';
    return [
      { title: 'Move to' },
      ...statuses.map(([status, label]) => ({ label, dot: DOTS[status], onSelect: () => onMove(t, { status }) })),
      ...(sorts && at > 0 ? [{ label: 'Up', onSelect: () => go(list[at - 2], list[at - 1]) }, { label: 'To the top', onSelect: () => go(null, list[0]) }] : []),
      ...(sorts && at < list.length - 1 ? [{ label: 'Down', onSelect: () => go(list[at + 1], list[at + 2]) }] : []),
    ];
  };

  const column = (lane, [status, label]) => {
    const all = tasks.filter((t) => t.status === status && lane.has(t));
    const list = status === 'done' ? [...all].sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))) : all;
    const cards = status === 'done' && !allDone ? list.slice(0, SHOWN) : list;
    const zone = `${status}|${lane.key}`;
    const here = drag?.zone === zone;
    const closed = held && !here && !allows(drag.id, zone);
    return (
      <section key={status} data-zone={zone} data-unsorted={status === 'done' ? '' : undefined} aria-label={lane.name ? `${label}, ${lane.name}` : label} className={`min-w-0 rounded-xl p-2 transition-[background-color,box-shadow,opacity] duration-150 max-md:w-[82vw] max-md:max-w-[340px] max-md:shrink-0 max-md:snap-center ${rows?.length ? 'min-h-[84px]' : 'min-h-[180px]'} ${here ? 'bg-brand-tint shadow-[inset_0_0_0_2px_theme(colors.brand.bright)]' : 'bg-ink/[.035]'} ${closed ? 'opacity-45' : ''}`}>
        {!rows?.length ? <Heading status={status} label={label} count={all.length} limit={limits[status]} onLimit={onLimit} /> : <h3 className="mb-1.5 px-1.5 pt-0.5 text-[13px] text-ink-3 md:hidden">{label}, {all.length}</h3>}
        <ul className="space-y-2">
          {withGap(cards, drag, zone, (t) => (
            <TaskCard
              key={t._id} task={t} project={projectName?.(t)} today={today} busy={busy} hidden={drag?.id === t._id}
              canMove={movable(t)} menu={menuOf(t, list)} onGrab={grab} onOpen={() => onOpen(t)}
              onTake={t.canTake ? () => onMove(t, { status: 'in_progress' }) : undefined}
              onAccept={manages && t.status === 'review' ? () => onMove(t, { status: 'done' }) : undefined}
              onReturn={() => onMove(t, { status: 'in_progress' })}
            />
          ))}
        </ul>
        {!all.length && !here && !rows?.length && <p className="px-1.5 py-3 text-[13px] text-ink-3">Nothing here</p>}
        {list.length > cards.length && <button type="button" onClick={() => setAllDone(true)} className="btn-quiet btn-sm mt-2">Show all {list.length}</button>}
        {status === 'todo' && onAdd && !rows?.length && <QuickAdd onAdd={onAdd} />}
      </section>
    );
  };

  const grid = 'flex gap-3 md:grid md:grid-cols-4';
  return (
    <div ref={root} className="relative">
      <div data-sideways className={`-mx-5 overflow-x-auto px-5 pb-2 md:mx-0 md:overflow-visible md:px-0 ${drag ? '' : 'max-md:snap-x max-md:snap-mandatory'}`}>
        {!rows?.length ? <div className={grid}>{TASK_STATUSES.map((s) => column(lanes[0], s))}</div> : (
          <div className="w-max min-w-full space-y-5 md:w-auto">
            <div className="hidden gap-3 md:grid md:grid-cols-4">
              {TASK_STATUSES.map(([status, label]) => <Heading key={status} status={status} label={label} count={tasks.filter((t) => t.status === status).length} limit={limits[status]} onLimit={onLimit} />)}
            </div>
            {lanes.map((lane) => {
              const open = tasks.filter((t) => lane.has(t) && t.status !== 'done');
              return (
                <div key={lane.key}>
                  <h2 className="sticky left-0 mb-2 flex w-max max-w-[86vw] items-center gap-2.5 font-semibold">{lane.person && <Avatar name={lane.person} className="h-7 w-7 rounded-md text-[11px]" />}<span className="truncate">{lane.name}</span><span className="shrink-0 text-[13px] font-medium text-ink-3">{open.length} open{lane.detail ? `, ${lane.detail(open)}` : ''}</span></h2>
                  <div className={grid}>{TASK_STATUSES.map((s) => column(lane, s))}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Heading({ status, label, count, limit, onLimit }) {
  const over = limit && count > limit;
  const limited = onLimit && ['in_progress', 'review'].includes(status);
  const number = `inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1.5 text-[13px] font-medium ${over ? 'bg-warn-tint text-warn' : 'bg-surface text-ink-2'}`;
  const text = limit ? `${count} of ${limit}` : count;
  return (
    <div className="mb-2 px-1.5 pt-1">
      <h2 className="flex items-center gap-2 font-semibold">
        <span className={`h-2.5 w-2.5 rounded-[3px] ${DOTS[status]}`} aria-hidden="true" />{label}
        {limited ? <button type="button" onClick={() => onLimit(status, label)} title="Set how many cards this column should hold" aria-label={`${label}: ${text}. Set a limit`} className={`${number} ml-auto transition-shadow hover:shadow-[0_0_0_1px_theme(colors.line.2)]`}>{text}</button> : <span className={`${number} ml-auto`}>{text}</span>}
      </h2>
      {over && <p className="mt-1 text-[13px] text-warn">Finish something here before starting more</p>}
    </div>
  );
}
