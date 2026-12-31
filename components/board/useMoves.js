'use client';

import { useState } from 'react';
import { boardAPI } from '../../lib/api';
import { TASK_STATUSES } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';

// Moves tasks on the board. A card is in its new place at once, and goes back when the server says no.
// Returns { arrange(tasks), move(task, changes), dialog, said }.
// `changes` is { status, sprint, assignee, person, above, below }, whatever is different.
export function useMoves({ run, manages }) {
  const confirm = useConfirm();
  const [moved, setMoved] = useState([]); // [{ id, patch, above, below }]
  const [handing, setHanding] = useState(null);
  const [said, setSaid] = useState('');

  const arrange = (tasks) => moved.reduce((list, { id, patch, above, below }) => {
    const task = list.find((t) => t._id === id);
    if (!task) return list;
    const next = { ...task, ...patch };
    if (!above && !below) return list.map((t) => (t._id === id ? next : t));
    const rest = list.filter((t) => t._id !== id);
    const at = above ? rest.findIndex((t) => t._id === above) + 1 : rest.findIndex((t) => t._id === below);
    return [...rest.slice(0, Math.max(at, 0)), next, ...rest.slice(Math.max(at, 0))];
  }, tasks);

  const send = async (task, { person, above, below, ...changes }, extra = {}, message = undefined) => {
    const entry = { id: task._id, above, below, patch: { ...changes, ...(person !== undefined && { assignee: person }) } };
    setMoved((m) => [...m, entry]);
    const ok = await run(() => boardAPI.move(task._id, { ...changes, from: task.status, above: above || undefined, below: below || undefined, ...extra }), message);
    setMoved((m) => m.filter((x) => x !== entry));
    if (ok) setSaid(`${task.title}: ${changes.status && changes.status !== task.status ? labelOf(TASK_STATUSES, changes.status) : 'moved'}`);
    return ok;
  };

  const move = async (task, changes) => {
    const to = changes.status || task.status;
    if (manages && task.status === 'review' && to === 'in_progress') {
      const note = await confirm({ title: 'Send it back?', body: `${task.assignee?.employeeName || 'Whoever does it'} sees your note next to the task.`, action: 'Send back', danger: false, input: { label: 'What has to change', required: true } });
      return note ? send(task, changes, { note }, 'Sent back') : false;
    }
    if (!manages && to === 'review' && task.status !== 'review') {
      setHanding({ task, changes });
      return false;
    }
    return send(task, changes, {}, to === 'done' && task.status === 'review' ? 'Task accepted' : undefined);
  };

  const dialog = (
    <>
      <p aria-live="polite" className="sr-only">{said}</p>
      {handing && (
        <RecordForm
          title="Hand in"
          description={handing.task.title}
          submitLabel="Hand in"
          initial={{ link: handing.task.link || '' }}
          onClose={() => setHanding(null)}
          onSave={(form) => send(handing.task, handing.changes, { link: form.link }, 'Handed in')}
          sections={[{ fields: [{ name: 'link', label: 'Link to the work', wide: true, optional: true, placeholder: 'https://', hint: 'The page, the pull request or the design' }] }]}
        />
      )}
    </>
  );
  return { arrange, move, dialog };
}
