'use client';

import { deliveryAPI } from '../../lib/api';
import { REASONS, daysBetween, dayText } from '../../lib/delivery';
import RecordForm from '../RecordForm';

const ASK = { revision: 'What the client wants changed', client: 'What we waited for', scope: 'What was added', ours: 'What takes longer', other: 'What happened' };

// Sets the deadline, moves it, or records a revision. The same form for BD and for the project manager.
export default function TimelineForm({ id, data, run, onClose }) {
  const { project, plan, today } = data;
  const first = !project.deadline;
  const open = plan.milestones.filter((m) => !m.doneOn).sort((a, b) => a.due.localeCompare(b.due));
  const save = (form) => run(() => deliveryAPI.changeTimeline(id, form), 'Saved, and the others know');
  return (
    <RecordForm
      title={first ? 'Set the deadline' : 'Change the timeline'}
      description={first ? undefined : `The deadline is ${dayText(project.deadline)}`}
      initial={{ reason: first ? 'first' : 'revision', text: '', milestone: '', deadline: project.deadline || '', moveFrom: open[0]?._id || '' }}
      onClose={onClose}
      onSave={save}
      summary={(f) => {
        const days = !first && f.deadline ? daysBetween(project.deadline, f.deadline) : 0;
        return days ? <p className="text-ink-2">The deadline moves <span className="font-medium text-ink">{Math.abs(days)} {Math.abs(days) === 1 ? 'day' : 'days'} {days > 0 ? 'later' : 'earlier'}</span></p> : null;
      }}
      sections={(f) => [{ fields: [
        !first && { name: 'reason', label: 'Why', required: true, wide: true, options: REASONS.filter(([key]) => key !== 'first') },
        f.reason === 'revision' && open.length > 0 && { name: 'milestone', label: 'Which milestone they want revised', wide: true, options: [['', 'The project as a whole'], ...open.map((m) => [m._id, m.title])] },
        !first && { name: 'text', label: ASK[f.reason], type: 'textarea', required: true, wide: true, maxLength: 1000 },
        { name: 'deadline', label: first ? 'Deadline' : 'New deadline', type: 'date', required: true, wide: true, min: f.deadline === project.deadline ? undefined : today, hint: f.reason === 'revision' ? 'Leave the date as it is when the revision fits in' : undefined },
        !first && f.deadline !== project.deadline && open.length > 0 && { name: 'moveFrom', label: 'Milestones that move along', wide: true, options: [['', 'None, only the deadline'], ...open.map((m, i) => [m._id, i ? `From ${m.title} on` : 'All open ones'])], hint: 'They move by the same number of days, with their open tasks' },
      ].filter(Boolean) }]}
    />
  );
}
