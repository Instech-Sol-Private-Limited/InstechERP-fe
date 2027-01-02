'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { errorText } from '../../lib/people';
import { useConfirm } from '../Confirm';
import SidePanel from '../SidePanel';
import { Empty } from '../ui';
import Feedback from './Feedback';

// What the AI suggests to add, as a list the person ticks and changes. `found` is { rows, use }, or null while `children` ask for
// it. Every ticked row is saved on its own with `save(row)`; what could not be saved stays in the list with its reason.
export default function Suggestions({ title, found, children, empty, one, many, save, onDone, onClose, more, maxTitle = 200, why = [] }) {
  const confirm = useConfirm();
  const [edits, setEdits] = useState({}); // row number -> what was changed
  const [off, setOff] = useState([]);
  const [saved, setSaved] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const rows = (found?.rows || []).map((r, key) => ({ ...r, ...edits[key], key })).filter((r) => !saved.includes(r.key));
  const ticked = rows.filter((r) => !off.includes(r.key));
  const set = (key, patch) => setEdits((e) => ({ ...e, [key]: { ...e[key], ...patch } }));
  const tick = (key) => setOff((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const canClose = async () => !busy && (!rows.length || confirm({ title: 'Leave without adding these?', body: 'The list is not kept.', action: 'Leave' }));
  const add = async (leave) => {
    setBusy(true);
    setErrors({});
    const done = [];
    const failed = {};
    // One after the other, so the order stays the same.
    for (const { key, quote, ...row } of ticked) {
      try {
        if (!row.title.trim()) throw new Error('Write what has to be done.');
        await save({ ...row, title: row.title.trim() }); // eslint-disable-line no-await-in-loop
        done.push(key);
      } catch (err) { failed[key] = err.response ? errorText(err, 'Could not be saved') : err.message || 'Could not be saved'; }
    }
    setSaved((s) => [...s, ...done]);
    setErrors(failed);
    setBusy(false);
    if (done.length) { toast.success(`${done.length} ${done.length === 1 ? one : many} added`); onDone(); }
    if (!Object.keys(failed).length) leave();
  };
  return (
    <SidePanel title={title} canClose={canClose} onClose={onClose} footer={rows.length > 0 && ((leave) => <button type="button" disabled={busy || !ticked.length} onClick={() => add(leave)} className="btn-primary">{busy ? 'Adding…' : `Add ${ticked.length} ${ticked.length === 1 ? one : many}`}</button>)}>
      {!found ? children : rows.length ? (
        <>
          <p className="mb-4 text-ink-2">Suggested by the AI. Change what is not right and take out what you do not need.</p>
          <ul className="space-y-3">
            {rows.map((r) => {
              const on = !off.includes(r.key);
              return (
                <li key={r.key} className={`rounded-lg border p-3 ${errors[r.key] ? 'border-bad' : 'border-line'} ${on ? '' : 'bg-canvas opacity-70'}`}>
                  <div className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`Add: ${r.title}`} checked={on} onChange={() => tick(r.key)} className="mt-3 h-4 w-4 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <textarea aria-label="What has to be done" rows={r.title.length > 48 ? 2 : 1} maxLength={maxTitle} disabled={!on} value={r.title} onChange={(e) => set(r.key, { title: e.target.value.replace(/\n/g, ' ') })} className="input !min-h-0 font-medium" />
                      {on && more(r, (patch) => set(r.key, patch))}
                      {r.quote && <p className="break-words text-[13px] text-ink-3">From the text: “{r.quote}”</p>}
                      {errors[r.key] && <p role="alert" className="text-[13px] font-medium text-bad">{errors[r.key]}</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-5"><Feedback id={found.use} why={why} /></div>
        </>
      ) : <Empty title={empty} />}
    </SidePanel>
  );
}
