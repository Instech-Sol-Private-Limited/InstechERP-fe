'use client';

import { addDays } from '../../lib/accounts';
import { KINDS, PRIORITIES, PRIORITY_CHOICES, SOURCES } from '../../lib/support';
import RecordForm from '../RecordForm';

export function TicketForm({ ticket, projects, onClose, onSave }) {
  return (
    <RecordForm
      title={ticket._id ? 'Edit ticket' : 'New client ticket'}
      description={ticket._id ? ticket.project.name : 'The time for the first answer starts when you save it'}
      submitLabel={ticket._id ? 'Save changes' : 'Add ticket'}
      initial={{ project: ticket.project?._id || (projects.length === 1 ? projects[0]._id : ''), title: ticket.title || '', details: ticket.details || '', contact: ticket.contact || '', source: ticket.source || 'email', kind: ticket.kind || '', priority: ticket.priority || 'normal', assignee: ticket.assignee?._id || '' }}
      derive={(patch) => (patch.project ? { assignee: '' } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const team = projects.find((p) => p._id === form.project)?.team || [];
        const now = ticket.assignee && !team.some((p) => p._id === ticket.assignee._id) ? [ticket.assignee] : [];
        return [{ fields: [
          !ticket._id && { name: 'project', label: 'Project', required: true, wide: true, options: [['', 'Choose a project'], ...projects.map((p) => [p._id, [p.name, p.clientName].filter(Boolean).join(', ')])] },
          { name: 'title', label: 'What the client reported', required: true, wide: true, maxLength: 160, placeholder: 'The booking form does not send emails' },
          { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 3000, placeholder: 'In the words of the client, with links to screenshots' },
          { name: 'kind', label: 'What is it', required: true, options: [['', 'Choose'], ...KINDS] },
          { name: 'priority', label: 'Priority', options: PRIORITY_CHOICES },
          { name: 'contact', label: 'Who at the client', optional: true, maxLength: 120 },
          { name: 'source', label: 'How it came in', options: SOURCES },
          { name: 'assignee', label: 'Who solves it', wide: true, options: [['', 'Nobody yet'], ...[...team, ...now].map((p) => [p._id, `${p.name}${p.manager ? ', project manager' : ''}`])], hint: 'Developers on the project and its project managers' },
        ] }];
      }}
    />
  );
}

export function AnswerForm({ ticket, onClose, onSave }) {
  return (
    <RecordForm
      title="What did you tell the client?"
      description="Write to the client yourself first. Nothing is sent from here"
      submitLabel="Save"
      initial={{ text: '', waiting: false }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'text', label: 'Your answer, in short', type: 'textarea', required: true, wide: true, maxLength: 2000, ai: false, placeholder: ticket.firstAnswerAt ? 'Asked which browser they use' : 'We have seen it and look into it today' },
        { name: 'waiting', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.waiting} onChange={(e) => set({ waiting: e.target.checked })} /> We now wait for the client. The clock stops until they reply</label> },
      ] }]}
    />
  );
}

export function TimeForm({ ticket, data, onClose, onSave }) {
  return (
    <RecordForm
      title="Log time"
      description={ticket.title}
      initial={{ date: data.today, hours: '', text: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'date', label: 'Day', type: 'date', required: true, min: data.earliest, max: data.today },
        { name: 'hours', label: 'Hours', type: 'number', required: true, step: 0.25, min: 0.25, max: 24 },
        { name: 'text', label: 'What you did', type: 'textarea', wide: true, optional: true, maxLength: 2000, ai: false, hint: 'It is also in the time logs of the project, where the project manager approves it' },
      ] }]}
    />
  );
}

const YEAR = 364;
export function PlanForm({ project: p, data, onClose, onSave }) {
  const plan = p.plan || { from: data.today, until: addDays(data.today, 30), kind: 'free', hours: null, note: '' };
  const times = PRIORITIES.flatMap(([key]) => ['answer', 'solve'].map((what) => [`${key}_${what}`, p.targets[key][what]]));
  return (
    <RecordForm
      title={`Support for ${p.name}`}
      description={p.clientName}
      submitLabel="Save plan"
      initial={{ from: plan.from || data.today, until: plan.until, kind: plan.kind, hours: plan.hours ?? '', note: plan.note, ...Object.fromEntries(times) }}
      // A paid plan usually starts now and runs for a year.
      derive={(patch) => (patch.kind === 'paid' && plan.kind === 'free' ? { from: data.today, until: addDays(data.today, YEAR) } : {})}
      onClose={onClose}
      onSave={({ from, until, kind, hours, note, ...form }) => onSave({ from, until, kind, hours, note, targets: Object.fromEntries(PRIORITIES.map(([key]) => [key, { answer: form[`${key}_answer`], solve: form[`${key}_solve`] }])) })}
      sections={(form) => [
        { fields: [
          { name: 'kind', label: 'Kind of support', wide: true, options: [['free', 'Free after delivery: bugs and questions'], ['paid', 'Paid: small changes too']] },
          { name: 'from', label: 'From', type: 'date', required: true },
          { name: 'until', label: 'Until', type: 'date', required: true, min: form.from || undefined },
          { name: 'hours', label: 'Hours included each month', type: 'number', optional: true, min: 0.5, max: 1000, hint: 'Empty means no limit' },
          { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 1000, ai: false, hint: 'What was agreed. Prices do not belong here, because developers and project managers can read it' },
        ] },
        { title: 'How fast we answer and solve', about: 'Hours, counted in office time. The usual ones are filled in', more: true, fields: PRIORITIES.flatMap(([key, label]) => [
          { name: `${key}_answer`, label: `${label}: first answer within`, type: 'number', required: true, min: 0.25, max: 1000 },
          { name: `${key}_solve`, label: `${label}: solved within`, type: 'number', required: true, min: 0.25, max: 1000 },
        ]) },
      ]}
    />
  );
}
