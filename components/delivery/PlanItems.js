'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { deliveryAPI } from '../../lib/api';
import { dayText } from '../../lib/delivery';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, IconButton } from '../ui';

// One list of the plan: milestones, what the client owes us, or risks. Ticking an item finishes it.
export default function PlanItems({ id, data, busy, run, list, title, description, noun, fields, blank, detail, doneText, tick, empty, badge, edits = true, ticks = true }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const items = [...data.plan[list]].sort((a, b) => !!a.doneOn - !!b.doneOn || String(a.due || '9').localeCompare(String(b.due || '9')));
  // Milestones read as a timeline, so finished ones stay in place.
  if (list === 'milestones') items.sort((a, b) => a.due.localeCompare(b.due));
  const save = (form) => run(() => (editing._id ? deliveryAPI.updateItem(id, list, editing._id, form) : deliveryAPI.addItem(id, list, form)), 'Saved');
  const remove = async (i) => {
    if (await confirm({ title: `Delete ${i.title}?`, body: list === 'milestones' ? 'Its tasks stay on the project.' : undefined })) run(() => deliveryAPI.deleteItem(id, list, i._id), 'Deleted');
  };
  return (
    <Card title={title} description={description} action={edits && <button type="button" onClick={() => setEditing(blank)} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add {noun}</button>} flush>
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${noun}` : `Add ${noun}`}
          initial={Object.fromEntries(Object.keys(blank).map((k) => [k, editing[k] ?? '']))}
          sections={[{ fields }]}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
      {items.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((i) => (
            <li key={i._id} className="flex items-start gap-3 px-5 py-3">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" disabled={busy || !ticks} checked={!!i.doneOn} aria-label={`${tick}: ${i.title}`} onChange={(e) => run(() => deliveryAPI.updateItem(id, list, i._id, { done: e.target.checked }))} />
              <div className="min-w-0 flex-1">
                <p className={`break-words font-medium ${i.doneOn ? 'text-ink-3' : ''}`}>{i.title}</p>
                <p className="break-words text-[13px] text-ink-3">{i.doneOn ? `${doneText} ${dayText(i.doneOn)}${i.doneBy?.name ? `, ${i.doneBy.name}` : ''}` : detail(i)}</p>
              </div>
              {badge?.(i)}
              {!i.doneOn && i.due && i.due < data.today && <Badge tone="bad" dot>Overdue</Badge>}
              {edits && <div className="-my-1.5 flex shrink-0"><IconButton icon={Pencil} label={`Edit ${i.title}`} onClick={() => setEditing(i)} /><IconButton icon={Trash2} label={`Delete ${i.title}`} disabled={busy} onClick={() => remove(i)} /></div>}
            </li>
          ))}
        </ul>
      ) : <p className="px-5 pb-5 text-ink-3">{empty}</p>}
    </Card>
  );
}
