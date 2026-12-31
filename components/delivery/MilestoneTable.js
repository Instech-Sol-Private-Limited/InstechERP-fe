'use client';

import { MILESTONE_STATES, PAYMENT_STATES } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { Badge, DataTable } from '../ui';

// The milestones of one project. BD also sees what the client pays for each; `milestone.payment` is only sent to them.
export default function MilestoneTable({ project, money = false }) {
  return (
    <DataTable
      label={`Milestones of ${project.name}`}
      rows={project.milestones}
      columns={[
        { label: 'Milestone', cell: (m) => <span className="block md:max-w-xs"><span className="font-medium">{m.title}</span>{(m.blocker || m.note) && <span className={`block text-[13px] ${m.blocker && !m.doneOn ? 'text-bad' : 'text-ink-3'}`}>{m.blocker && !m.doneOn ? `Held up: ${m.blocker}` : m.note}</span>}</span> },
        { label: 'Status', cell: (m) => <Badge tone={MILESTONE_STATES[m.state][1]} dot>{MILESTONE_STATES[m.state][0]}</Badge> },
        { label: 'Start', cell: (m) => (m.startOn ? dayText(m.startOn) : '—') },
        { label: 'Expected', cell: (m) => <span className="whitespace-nowrap">{dayText(m.due)}{m.planned !== m.due && <span className="block text-[13px] text-ink-3">first {dayText(m.planned)}</span>}</span> },
        { label: 'Reached', cell: (m) => (m.doneOn ? <span className="whitespace-nowrap">{dayText(m.doneOn)}</span> : '—') },
        { label: 'Last revision', cell: (m) => (m.revisedOn ? dayText(m.revisedOn) : '—') },
        { label: 'Tasks done', right: true, cell: (m) => (m.percent === null ? '—' : `${m.percent}%`) },
        money && { label: 'Payment', right: true, cell: (m) => (m.payment ? <span className="whitespace-nowrap"><span className="font-medium text-ink">{formatMoney(m.payment.amount, m.payment.currency)}</span><span className={`block text-[13px] ${m.payment.state === 'ready' ? 'text-warn' : 'text-ink-3'}`}>{PAYMENT_STATES[m.payment.state][0]}</span></span> : '—') },
      ].filter(Boolean)}
    />
  );
}

const WAITS = ['blocked', 'late'];
export const SHOW = [['active', 'In progress'], ['stuck', 'Late or blocked'], ['delivered', 'Delivered'], ['all', 'All']];
export const FILTERS = {
  active: (p) => p.status === 'active' && !p.deliveredOn && p.deliveryStage !== 'delivered',
  stuck: (p) => p.status === 'active' && p.milestones.some((m) => WAITS.includes(m.state)),
  delivered: (p) => p.status === 'completed' || !!p.deliveredOn || p.deliveryStage === 'delivered',
  all: () => true,
};

// Under the name of each project: what the client owes, and how it ended.
export function projectLine(p) {
  return [
    p.clientName,
    p.waitingFor.length > 0 && `waiting for the client: ${p.waitingFor.map((m) => m.title).join(', ')}`,
    p.deliveredOn && `handed over ${dayText(p.deliveredOn)}`,
    p.acceptedOn && `accepted ${dayText(p.acceptedOn)}`,
    p.rating && `rated ${p.rating} of 5`,
  ].filter(Boolean).join('. ');
}
