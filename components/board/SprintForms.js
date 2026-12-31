'use client';

import { boardAPI } from '../../lib/api';
import { plural } from '../../lib/people';
import RecordForm from '../RecordForm';

const later = (day, by) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86400000).toISOString().slice(0, 10);

// Two weeks after the sprint before it, unless somebody chooses other dates.
export function SprintForm({ sprint, project, sprints, today, run, onClose, onDelete }) {
  const last = sprints.filter((s) => s.status !== 'done').map((s) => s.endOn).sort().pop();
  const start = last && last >= today ? later(last, 1) : today;
  const number = Math.max(sprints.length, ...sprints.map((s) => Number(s.name.match(/^Sprint (\d+)$/)?.[1]) || 0)) + 1;
  const initial = sprint._id ? { name: sprint.name, goal: sprint.goal, startOn: sprint.startOn, endOn: sprint.endOn } : { name: `Sprint ${number}`, goal: '', startOn: start, endOn: later(start, 13) };
  return (
    <RecordForm
      title={sprint._id ? 'Edit sprint' : 'New sprint'}
      submitLabel={sprint._id ? 'Save changes' : 'Add sprint'}
      initial={initial}
      onClose={onClose}
      onSave={(form) => run(() => (sprint._id ? boardAPI.updateSprint(sprint._id, form) : boardAPI.createSprint({ ...form, project })), sprint._id ? 'Sprint saved' : 'Sprint added')}
      sections={(form) => [{
        fields: [
          { name: 'name', label: 'Name', required: true, wide: true, maxLength: 60 },
          { name: 'goal', label: 'Goal', type: 'textarea', wide: true, optional: true, maxLength: 300, placeholder: 'The client can order and pay on the test site' },
          { name: 'startOn', label: 'Starts', type: 'date', required: true, disabled: sprint.status === 'active' },
          { name: 'endOn', label: 'Ends', type: 'date', required: true, min: form.startOn },
          sprint.status === 'planned' && { name: 'delete', wide: true, render: () => <button type="button" onClick={onDelete} className="btn-quiet btn-sm text-bad">Delete this sprint</button> },
        ],
      }]}
    />
  );
}

export function FinishForm({ sprint, tasks, sprints, run, onClose }) {
  const open = tasks.filter((t) => t.status !== 'done').length;
  const next = sprints.filter((s) => s.status === 'planned');
  return (
    <RecordForm
      title={`Finish ${sprint.name}`}
      description={`${tasks.length - open} of ${plural(tasks.length, 'task')} done`}
      submitLabel="Finish sprint"
      initial={{ to: next[0]?._id || '' }}
      onClose={onClose}
      onSave={(form) => run(() => boardAPI.finishSprint(sprint._id, form.to || null), 'Sprint finished')}
      sections={[{
        fields: [open
          ? { name: 'to', label: `Where should the ${open === 1 ? 'unfinished task' : `${open} unfinished tasks`} go?`, wide: true, options: [...next.map((s) => [s._id, s.name]), ['', 'Back to the list, not in a sprint']] }
          : { name: 'all', wide: true, render: () => <p className="text-ink-2">Everything is done. Well done to the team.</p> }],
      }]}
    />
  );
}
