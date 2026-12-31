'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { bdAPI } from '../../lib/api';
import { PAYMENT_STATES } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { MILESTONE_STATES, dayText, hoursText, isLate, milestoneState, projectLink } from '../../lib/delivery';
import { runsBd } from '../../lib/roles';
import { useAuth } from '../../contexts/AuthContext';
import { paymentWhen, usePayments } from '../bd/usePayments';
import { Badge, Card, DataTable, Empty, Person } from '../ui';

const Payment = ({ s }) => (
  <span className="block md:max-w-xs">
    <span className="flex flex-wrap items-center gap-2"><span className="font-medium text-ink">{formatMoney(s.amount, s.currency)}</span><Badge tone={PAYMENT_STATES[s.state][1]} dot>{PAYMENT_STATES[s.state][0]}</Badge></span>
    {s.state !== 'planned' && <span className={`block text-[13px] ${s.late ? 'text-bad' : 'text-ink-3'}`}>{paymentWhen(s)}{s.late && ', late'}{s.invoice && `, invoice ${s.invoice.number || 'draft'}`}</span>}
    {s.state === 'requested' && s.reminders.length > 0 && <span className="block text-[13px] text-ink-3">{dayText(s.reminders[s.reminders.length - 1].day)}: {s.reminders[s.reminders.length - 1].note}</span>}
  </span>
);

function Milestones({ id, data, busy, run }) {
  const { plan, tasks, today, money, can } = data;
  const { actions, forms, add } = usePayments({ today, busy, run, asks: !!money, project: money, milestones: plan.milestones });
  const paid = money?.payments || [];
  // A payment stands beside its milestone. The ones without a milestone, such as weeks of hours, follow.
  const rows = [
    ...[...plan.milestones].sort((a, b) => a.due.localeCompare(b.due)).flatMap((m) => {
      const own = paid.filter((s) => s.milestone?._id === m._id);
      return own.length ? own.map((s, i) => ({ key: s._id, m, payment: s, again: i > 0 })) : [{ key: m._id, m }];
    }),
    ...paid.filter((s) => !s.milestone).map((s) => ({ key: s._id, payment: s })),
  ];
  const planned = Math.round(paid.reduce((t, s) => t + s.amount, 0) * 100) / 100;
  const missing = money?.type === 'fixed' && money.agreed ? Math.round((money.agreed - planned) * 100) / 100 : 0;
  const { week } = money || {};
  return (
    <Card
      title={money ? 'Milestones and payments' : 'Milestones'}
      description={money ? 'When a milestone is reached, ask the client for its payment here' : undefined}
      action={(
        <>
          {can.sheet && <Link href={projectLink(id, 'plan')} className="btn-secondary btn-sm">Edit milestones</Link>}
          {money && <button type="button" onClick={() => add()} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add a payment</button>}
        </>
      )}
      flush
    >
      {forms}
      {missing > 0 && <p className="px-5 pb-4 text-warn">{formatMoney(missing, money.currency)} of the agreed {formatMoney(money.agreed, money.currency)} has no payment yet.</p>}
      {week && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p>{hoursText(week.hours)} were logged from {dayText(week.from)} to {dayText(week.to)}{week.amount > 0 && `, worth ${formatMoney(week.amount, money.currency)}`}</p>
          <button type="button" onClick={() => add({ title: `Hours of ${dayText(week.from)} to ${dayText(week.to)}`, hours: week.hours, amount: week.amount || '', due: week.to, week: week.from })} className="btn-primary btn-sm">Add as a payment</button>
        </div>
      )}
      <DataTable
        label="Milestones"
        rows={rows}
        rowKey={(r) => r.key}
        columns={[
          { label: 'Milestone', cell: ({ m, payment }) => <span className="block md:max-w-xs"><span className="font-medium">{m?.title || payment.title}</span>{m?.blocker && !m.doneOn && <span className="block text-[13px] text-bad">Held up: {m.blocker}</span>}{payment?.about && <span className="block text-[13px] text-ink-3">{payment.about}</span>}</span> },
          { label: 'Work', cell: ({ m, again }) => {
            if (!m || again) return '—';
            const [label, tone] = MILESTONE_STATES[milestoneState(m, tasks, today)];
            return <Badge tone={tone} dot>{label}</Badge>;
          } },
          { label: 'Date', cell: ({ m, payment }) => <span className="whitespace-nowrap">{m ? dayText(m.doneOn || m.due) : payment.due ? dayText(payment.due) : '—'}</span> },
          money && { label: 'Payment', cell: ({ payment }) => (payment ? <Payment s={payment} /> : <span className="text-ink-3">None</span>) },
          !money && { label: 'Payment', cell: ({ m }) => (data.paymentWaits.includes(m._id) ? 'The client pays for it' : <span className="text-ink-3">None</span>) },
        ].filter(Boolean)}
        actions={money ? ({ payment }) => (payment ? actions({ ...payment, project: { ...payment.project } }) : null) : undefined}
        empty={<Empty title="No milestones yet">{can.sheet ? 'Add them under Plan.' : 'The project manager has not added any.'}</Empty>}
      />
    </Card>
  );
}

const TaskList = ({ title, tasks, today, empty, done }) => (
  <Card title={title} flush>
    {tasks.length ? (
      <ul className="divide-y divide-line border-t border-line">
        {tasks.map((t) => (
          <li key={t._id} className="px-5 py-2.5">
            <p className="break-words">{t.title}</p>
            <p className="text-[13px] text-ink-3">{[t.assignee?.employeeName || 'Nobody yet', done ? t.doneAt && `done ${dayText(t.doneAt)}` : t.due && `due ${dayText(t.due)}`].filter(Boolean).join(', ')}{!done && isLate(t, today) && <span className="text-bad">, late</span>}{t.blocked && <span className="text-bad">. Waiting for: {t.blocked}</span>}</p>
          </li>
        ))}
      </ul>
    ) : <p className="px-5 pb-5 text-ink-3">{empty}</p>}
  </Card>
);

function People({ id, data, busy, run }) {
  const { user } = useAuth();
  const { project, team, tasks, money } = data;
  // Everybody on the project, and whoever has a task without being assigned to it.
  const people = new Map(team.map((p) => [p._id, p]));
  tasks.forEach(({ assignee: a }) => { if (a && !people.has(a._id)) people.set(a._id, { _id: a._id, name: a.employeeName, role: a.designation }); });
  const work = (p) => {
    const own = tasks.filter((t) => t.assignee?._id === p._id);
    const now = own.find((t) => t.status === 'in_progress');
    return now ? `Now: ${now.title}` : own.length ? `${own.filter((t) => t.status === 'done').length} of ${own.length} tasks done` : 'No tasks yet';
  };
  const choose = money && runsBd(user) && money.people.length > 0;
  return (
    <Card title="Who works on it" flush>
      <ul className="divide-y divide-line border-t border-line">
        {project.projectManagers.map((m) => <li key={m._id} className="px-5 py-3"><Person name={m.name} detail="Project manager" /></li>)}
        {[...people.values()].map((p) => <li key={p._id} className="px-5 py-3"><Person name={p.name} detail={[p.role, work(p)].filter(Boolean).join('. ')} /></li>)}
        {(project.bd || choose) && (
          <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
            {project.bd ? <Person name={project.bd.name} detail="Won it" /> : <span className="text-ink-3">Nobody in BD yet</span>}
            {choose && (
              <select aria-label="Who won it" className="input h-9 w-auto" disabled={busy} value={project.bd?._id || ''} onChange={(e) => run(() => bdAPI.setBd(id, e.target.value), 'Saved')}>
                <option value="">Nobody</option>
                {[...money.people, ...(project.bd && !money.people.some((p) => p._id === project.bd._id) ? [project.bd] : [])].map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            )}
          </li>
        )}
      </ul>
    </Card>
  );
}

// The whole project on one page, the same for BD and for the project manager. Only BD's side has amounts.
export default function OverviewView(props) {
  const { id, data } = props;
  const { tasks, updates, today, plan } = data;
  const now = tasks.filter((t) => ['in_progress', 'review'].includes(t.status) || (t.blocked && t.status !== 'done'));
  const next = tasks.filter((t) => t.status === 'todo' && !t.blocked);
  const done = tasks.filter((t) => t.status === 'done').sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')));
  const missing = plan.materials.filter((m) => !m.doneOn);
  const more = (list) => (list.length > 5 ? `, 5 of ${list.length}` : '');
  return (
    <div className="space-y-6">
      <Milestones {...props} />
      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <People {...props} />
        <TaskList title={`Being worked on${more(now)}`} tasks={now.slice(0, 5)} today={today} empty="Nothing right now." />
        <TaskList title={`Still to do${more(next)}`} tasks={next.slice(0, 5)} today={today} empty={tasks.length ? 'Everything has been started.' : 'No tasks yet.'} />
        <TaskList title={`Done${more(done)}`} tasks={done.slice(0, 5)} today={today} empty="Nothing yet." done />
        <Card title="Needed from the client" action={<Link href={projectLink(id, 'brief')} className="link">Open the list</Link>}>
          {missing.length ? <ul className="space-y-1.5">{missing.map((m) => <li key={m._id} className="break-words">{m.title}{m.due && <span className={m.due < today ? 'text-bad' : 'text-ink-3'}>, by {dayText(m.due)}</span>}</li>)}</ul> : <p className="text-ink-3">Nothing is missing.</p>}
        </Card>
        <Card title="Last client update" action={<Link href={projectLink(id, 'updates')} className="link">All updates</Link>}>
          {updates.length ? <><p className="line-clamp-4 whitespace-pre-line break-words">{updates[0].summary}</p><p className="mt-1 text-[13px] text-ink-3">{[dayText(updates[0].day), updates[0].by?.name].filter(Boolean).join(', ')}</p></> : <p className="text-ink-3">None yet.</p>}
        </Card>
      </div>
    </div>
  );
}
