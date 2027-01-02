'use client';

import { useEffect, useRef, useState } from 'react';
import { aiAPI, projectTasksAPI } from '../../lib/api';
import { WORK } from '../../lib/designations';
import { errorText } from '../../lib/people';
import Suggestions from './Suggestions';

// The agreed scope of a project, split into tasks. Who does them and by when is for the project manager.
export default function TasksFromScope({ project, milestones, why, onDone, onClose }) {
  const [found, setFound] = useState(null);
  const [failure, setFailure] = useState('');
  const asked = useRef(false);
  const ask = async () => {
    setFailure('');
    try { setFound((await aiAPI.tasks(project)).data.data); } catch (err) { setFailure(errorText(err, 'The AI did not answer. Check your connection and try again.')); }
  };
  useEffect(() => { if (!asked.current) { asked.current = true; ask(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Suggestions
      title="Tasks from the scope" found={found} why={why} maxTitle={160} empty="The tasks you have already cover the scope" one="task" many="tasks"
      onDone={onDone} onClose={onClose}
      save={(row) => projectTasksAPI.create({ ...row, project })}
      more={(r, set) => (
        <>
          <textarea aria-label="Details" rows={3} maxLength={4000} value={r.details} onChange={(e) => set({ details: e.target.value })} className="input" />
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Kind of work" value={r.work} onChange={(e) => set({ work: e.target.value })} className="input"><option value="">Any kind of work</option>{WORK.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
            {milestones.length > 0 && <select aria-label="Milestone" value={r.milestone} onChange={(e) => set({ milestone: e.target.value })} className="input"><option value="">No milestone</option>{milestones.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}</select>}
          </div>
        </>
      )}
    >
      {failure ? <div><p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 font-medium text-bad">{failure}</p><button type="button" onClick={ask} className="btn-secondary mt-3">Try again</button></div>
        : <p role="status" className="text-ink-2">Reading the scope and the tasks you have…</p>}
    </Suggestions>
  );
}
