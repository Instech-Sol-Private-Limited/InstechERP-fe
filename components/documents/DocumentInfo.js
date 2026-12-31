'use client';

import { useState } from 'react';
import { Copy, History as HistoryIcon, Lock, SlidersHorizontal, Trash2, Undo2 } from 'lucide-react';
import { shortDate } from '../../lib/people';
import RecordForm from '../RecordForm';
import { Badge, IconButton } from '../ui';
import { detailFields } from './FileForm';
import { Marks } from './RecordDocuments';
import Side from './Side';

function DetailsForm({ data, onSave, onClose }) {
  const { document: d } = data;
  return (
    <RecordForm
      title="Name and access"
      initial={{ name: d.name, category: d.category || (data.categories[d.about] || data.categories.none).slice(-1)[0].key, expiresOn: d.expiresOn || '', pay: d.pay, prices: d.prices, team: d.team }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'name', label: 'Name', required: true, wide: true, maxLength: 140 },
        // Only documents that belong to a project itself have a team that could open them.
        ...detailFields(d.about === 'project' && !d.onProject ? 'none' : d.about, data, form),
      ] }]}
    />
  );
}

// What the ERP knows about a document, next to the text or the file. `children` comes above the facts.
export default function DocumentInfo({ data, busy, onDetails, onHistory, onCopy, onDelete, onTakeBack, children }) {
  const { document: d, sends } = data;
  const [editing, setEditing] = useState(false);
  const kind = (data.categories[d.about] || data.categories.none).find((c) => c.key === d.category)?.label;
  const facts = [['Kind', kind], ['About', d.recordName], ['Template', d.templateName], ['Made by', d.createdBy?.name], ['Made on', shortDate(d.createdAt)], d.status === 'final' && ['Final since', `${shortDate(d.finalAt)}${d.finalBy ? `, ${d.finalBy.name}` : ''}`]];
  const change = d.canEdit && d.status === 'draft';
  return (
    <>
      {editing && <DetailsForm data={data} onSave={onDetails} onClose={() => setEditing(false)} />}
      <Side title="Document">
        <div className="space-y-4">
          {children}
          <dl className="space-y-1.5 text-[13px]">
            {facts.filter((row) => row && row[1]).map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-20 shrink-0 text-ink-3">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
          </dl>
          {(d.expiresOn || d.team) && <p className="flex flex-wrap gap-1.5"><Marks document={{ ...d, pay: false, prices: false }} />{d.expiresOn && <span className="text-[13px] text-ink-3">Valid until {shortDate(d.expiresOn)}</span>}</p>}
          {d.pay && <p className="flex gap-2 text-[13px] text-ink-2"><Lock size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Holds a salary, so only people who may see salaries can open it.</p>}
          {d.prices && <p className="flex gap-2 text-[13px] text-ink-2"><Lock size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Holds prices, so project managers and developers cannot open it.</p>}
          <div className="-ml-2 flex items-center gap-1">
            <button type="button" disabled={busy} onClick={onHistory} className="btn-quiet btn-sm"><HistoryIcon size={16} strokeWidth={1.5} /> History</button>
            {change && <IconButton icon={SlidersHorizontal} label="Name and access" disabled={busy} onClick={() => setEditing(true)} />}
            <IconButton icon={Copy} label="Make a copy" disabled={busy} onClick={onCopy} />
            {d.canDelete && d.status === 'draft' && <IconButton icon={Trash2} label="Delete this document" disabled={busy} onClick={onDelete} />}
          </div>
        </div>
      </Side>
      {sends.length > 0 && (
        <Side title="Sent to">
          <ul className="space-y-3">
            {sends.map((s) => (
              <li key={s._id} className="flex items-start justify-between gap-2">
                <span className="min-w-0"><span className="block break-words font-medium">{s.employee}</span><span className="block text-[13px] text-ink-3">{shortDate(s.at)}{s.emailed && ', also by email'}</span><Badge tone={s.openedAt ? 'good' : 'info'} dot>{s.openedAt ? `Opened ${shortDate(s.openedAt)}` : 'Not opened yet'}</Badge></span>
                {data.canSend && <IconButton icon={Undo2} label={`Take back from ${s.employee}`} disabled={busy} onClick={() => onTakeBack(s)} />}
              </li>
            ))}
          </ul>
        </Side>
      )}
    </>
  );
}
