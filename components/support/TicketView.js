'use client';

import { useState } from 'react';
import Link from 'next/link';
import { bugsAPI, changesAPI, supportAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { CHANGE_LABELS, CHANGE_TONES, hoursText, projectLink } from '../../lib/delivery';
import { opensArea } from '../../lib/designations';
import { BUG_LABELS, BUG_TONES, devLink } from '../../lib/development';
import { formatMoment, plural } from '../../lib/people';
import { labelOf } from '../../lib/projects';
import { runsProjects, worksInDevelopment } from '../../lib/roles';
import { KIND_NAMES, NOTE_TITLES, NOT_COVERED, PRIORITIES, PRIORITY_TONES, SOURCES, STATES, dueText, isOpen } from '../../lib/support';
import { useConfirm } from '../Confirm';
import { ChangeForm } from '../delivery/ChangesPanel';
import { BugForm } from '../development/BugsPanel';
import SidePanel from '../SidePanel';
import { Badge } from '../ui';
import { AnswerForm, TicketForm, TimeForm } from './forms';

export const StateBadge = ({ status }) => <Badge tone={STATES[status][1]} dot>{STATES[status][0]}</Badge>;
export const PriorityBadge = ({ priority }) => <Badge tone={PRIORITY_TONES[priority]}>{labelOf(PRIORITIES, priority)}</Badge>;

// What has to happen next, and by when.
export function Due({ ticket: t }) {
  if (!t.clock) return <span className="text-ink-3">{t.status === 'waiting' ? 'The clock stands still' : t.solvedAt ? `Solved ${t.solvedLate ? 'late' : 'in time'}` : '—'}</span>;
  const { what, due, late, soon } = t.clock;
  return <span className={late ? 'font-medium text-bad' : soon ? 'font-medium text-warn' : ''}>{what === 'answer' ? 'First answer' : 'Solution'} {late ? 'was due' : 'due'} {dueText(due)}</span>;
}

const Fact = ({ label, children }) => (children ? <div className="grid grid-cols-[130px_1fr] gap-4 py-2"><dt className="text-ink-3">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div> : null);

export default function TicketView({ ticket: t, data, busy, run, onClose }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [form, setForm] = useState(null); // edit, answer, time, change, or the data of the bug form
  const close = () => setForm(null);
  const open = isOpen(t);
  const { manages } = data;
  const state = (to, message, text) => run(() => supportAPI.state(t._id, { to, text }), message);
  const ask = async (to, options, message) => {
    const text = await confirm({ danger: false, ...options });
    if (text !== null) state(to, message, text === true ? '' : text);
  };
  const solve = () => ask('solved', { title: 'Is it solved?', body: 'Whoever wrote the ticket down hears it, and tells the client.', action: 'Solved', input: { label: 'What you did (optional)' } }, 'Solved');
  const addNote = async () => {
    const text = await confirm({ title: 'Note for the team', body: 'Whoever has the ticket and whoever wrote it down get it. The client does not see it.', action: 'Add note', danger: false, input: { label: 'Note', required: true } });
    if (text) run(() => supportAPI.note(t._id, text), 'Note added');
  };
  const remove = async () => {
    if (await confirm({ title: 'Delete this ticket?', body: 'Only for a ticket added by mistake.' }) && (await run(() => supportAPI.delete(t._id), 'Ticket deleted'))) onClose();
  };
  // Managers choose who fixes the bug, so their form needs the people.
  const reportBug = () => (runsProjects(user) ? run(async () => setForm((await bugsAPI.list()).data.data)) : setForm({ manages: false, canFix: false, projects: [t.project], people: [] }));
  const seesBugs = worksInDevelopment(user) && opensArea(user, 'bugs');
  const steps = {
    new: [['Answer the client', () => setForm('answer')], ['Solved', solve]],
    in_progress: [['Solved', solve], t.firstAnswerAt && ['Waiting for the client', () => state('waiting', 'The clock stands still now')], ['Answer the client', () => setForm('answer')]],
    waiting: [['The client replied', () => state('in_progress', 'The clock runs again')], ['Solved', solve]],
    solved: manages ? [['Close ticket', () => state('closed', 'Ticket closed')], ['Open again', () => ask('reopened', { title: 'Open it again?', action: 'Open again', input: { label: 'What is still wrong', required: true } }, 'Open again')]] : [],
    closed: manages ? [['Open again', () => ask('reopened', { title: 'Open it again?', action: 'Open again', input: { label: 'What is still wrong', required: true } }, 'Open again')]] : [],
  }[t.status].filter(Boolean);
  const more = [
    ['Add a note', addNote],
    t.status !== 'closed' && ['Log time', () => setForm('time')],
    manages && t.status !== 'closed' && ['Edit', () => setForm('edit')],
    open && t.kind === 'bug' && !t.bug && seesBugs && ['Report it as a bug', reportBug],
    manages && !t.hours && open && ['Delete', remove],
  ].filter(Boolean);

  return (
    <>
      <SidePanel
        title={<><h2 className="break-words text-lg font-semibold leading-7">{t.title}</h2><p className="text-[13px] text-ink-3">{[t.project.name, t.project.clientName].filter(Boolean).join(', ')}</p></>}
        onClose={onClose}
        footer={steps.length > 0 && steps.map(([label, act], i) => <button key={label} type="button" disabled={busy} onClick={act} className={`${i ? 'btn-secondary' : 'btn-primary order-last max-sm:order-first max-sm:w-full'} max-sm:grow`}>{label}</button>)}
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><StateBadge status={t.status} /><PriorityBadge priority={t.priority} /><Due ticket={t} /></div>
          {t.notCovered && !t.change && (
            <div className="rounded-lg bg-warn-tint px-4 py-3 text-warn">
              <p>{NOT_COVERED[t.notCovered]}{manages && !runsProjects(user) && ' Ask the project manager for a scope change, or offer a paid plan.'}</p>
              {runsProjects(user) && <button type="button" onClick={() => setForm('change')} className="btn-secondary btn-sm mt-2.5">Make it a scope change</button>}
            </div>
          )}
          {t.details && <p className="whitespace-pre-line break-words">{t.details}</p>}
          <dl className="divide-y divide-line border-y border-line">
            <Fact label="Who solves it">{t.assignee?.name || <span className="text-warn">Nobody yet</span>}</Fact>
            <Fact label="Kind">{KIND_NAMES[t.kind]}</Fact>
            <Fact label="From">{[t.contact, t.source !== 'other' && labelOf(SOURCES, t.source)].filter(Boolean).join(', ')}</Fact>
            <Fact label="Written down">{[formatMoment(t.createdAt), t.createdBy?.name].filter(Boolean).join(', ')}</Fact>
            <Fact label="First answer">{t.firstAnswerAt && `${formatMoment(t.firstAnswerAt)}, ${t.answeredLate ? 'late' : 'in time'}`}</Fact>
            <Fact label="Solved">{t.solvedAt && `${formatMoment(t.solvedAt)}, ${t.solvedLate ? 'late' : 'in time'}`}</Fact>
            <Fact label="Time spent">{t.hours > 0 && hoursText(t.hours)}</Fact>
            <Fact label="Opened again">{t.reopened > 0 && plural(t.reopened, 'time')}</Fact>
            <Fact label="Bug">{t.bug && <span className="flex flex-wrap items-center gap-2">{seesBugs ? <Link href={devLink('bugs', t.bug._id)} className="link">{t.bug.title}</Link> : t.bug.title}<Badge tone={BUG_TONES[t.bug.status]} dot>{BUG_LABELS[t.bug.status]}</Badge></span>}</Fact>
            <Fact label="Scope change">{t.change && <span className="flex flex-wrap items-center gap-2">{manages ? <Link href={projectLink(t.project._id, 'changes')} className="link">{t.change.title}</Link> : t.change.title}<Badge tone={CHANGE_TONES[t.change.status]} dot>{CHANGE_LABELS[t.change.status]}</Badge></span>}</Fact>
          </dl>
          <div className="-mx-3 flex flex-wrap">{more.map(([label, act]) => <button key={label} type="button" disabled={busy} onClick={act} className="btn-quiet btn-sm">{label}</button>)}</div>
          {t.notes.length > 0 && (
            <ul className="space-y-2">
              {t.notes.map((n, i) => (
                <li key={i} className={`rounded-lg px-3 py-2 ${n.kind === 'note' ? 'bg-canvas' : n.kind === 'reopened' ? 'bg-warn-tint' : 'bg-brand-tint'}`}>
                  <p className="text-[13px] text-ink-3">{[NOTE_TITLES[n.kind], n.by?.name || 'Former user', formatMoment(n.at)].filter(Boolean).join(', ')}</p>
                  {n.text && <p className="whitespace-pre-wrap break-words">{n.text}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SidePanel>
      {form === 'edit' && <TicketForm ticket={t} projects={data.projects} onClose={close} onSave={({ project, ...values }) => run(() => supportAPI.update(t._id, values), 'Saved')} />}
      {form === 'answer' && <AnswerForm ticket={t} onClose={close} onSave={(values) => run(() => supportAPI.answer(t._id, values), 'Saved')} />}
      {form === 'time' && <TimeForm ticket={t} data={data} onClose={close} onSave={(values) => run(() => supportAPI.time(t._id, values), 'Time saved')} />}
      {form === 'change' && <ChangeForm change={{ project: t.project._id, title: t.title, details: t.details }} onClose={close} onSave={(values) => run(() => changesAPI.create({ ...values, ticket: t._id }), 'Sent for approval. Tell the client that it is extra work')} />}
      {form?.projects && <BugForm bug={{ project: t.project, title: t.title, actual: t.details.slice(0, 1000), foundBy: 'client' }} data={form} onClose={close} onSave={(values) => run(() => bugsAPI.create({ ...values, ticket: t._id }), 'Bug reported')} />}
    </>
  );
}
