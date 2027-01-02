'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Trash2 } from 'lucide-react';
import { deliveryAPI } from '../../lib/api';
import { readable } from '../../lib/accounts';
import { HEALTH } from '../../lib/projects';
import { errorText, formatDay } from '../../lib/people';
import ClientWords from '../ai/ClientWords';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Card, Empty, IconButton, StatusBadge } from '../ui';

const PARTS = [['done', 'Done since the last update'], ['next', 'Coming up'], ['needed', 'What we need from you']];
const asText = (project, u) => [`${project.name}, update of ${formatDay(u.day)}`, u.summary, ...PARTS.filter(([key]) => u[key]).map(([key, label]) => `${label}:\n${u[key]}`)].filter(Boolean).join('\n\n');

export default function UpdatesView({ id, data, busy, run }) {
  const confirm = useConfirm();
  const [draft, setDraft] = useState(null);
  const [opening, setOpening] = useState(false);
  const { updates, project, can } = data;
  const write = async () => {
    setOpening(true);
    try {
      const d = (await deliveryAPI.draftUpdate(id)).data.data;
      setDraft({ summary: '', health: d.health, ...Object.fromEntries(PARTS.map(([key]) => [key, readable(d[key])])) });
    } catch (err) {
      toast.error(errorText(err, 'Could not prepare the update. Please try again.'));
    }
    setOpening(false);
  };
  const copy = async (u) => {
    try {
      await navigator.clipboard.writeText(asText(project, u));
      toast.success('Copied. Paste it where you talk to the client');
    } catch {
      toast.error('Your browser did not allow copying. Select the text instead.');
    }
  };
  const remove = async (u) => {
    if (await confirm({ title: 'Delete this update?', body: 'It is only removed here, not from where you sent it.' })) run(() => deliveryAPI.deleteUpdate(id, u._id), 'Update deleted');
  };
  const button = can.run && <button type="button" disabled={opening} onClick={write} className="btn-primary btn-sm">{opening ? 'Preparing…' : 'Write an update'}</button>;
  return (
    <Card title="Client updates" description={can.run ? 'One a week. The ERP fills in what was done, you check it and send it yourself.' : 'Written by the project manager. Copy one and send it to the client'} action={updates.length > 0 && button} flush>
      {draft && (
        <RecordForm
          title="Client update"
          description="Filled in from the tasks and the plan. Reword it for the client."
          submitLabel="Save update"
          initial={draft}
          onClose={() => setDraft(null)}
          onSave={(form) => run(() => deliveryAPI.addUpdate(id, form), 'Saved. Copy it and send it to the client')}
          sections={[
            { fields: [{ name: 'words', wide: true, render: (form, set) => <ClientWords project={id} form={form} set={set} /> }, { name: 'summary', label: 'In short', type: 'textarea', wide: true, required: true, maxLength: 2000, placeholder: 'The home page is ready for your feedback.' }, ...PARTS.map(([name, label]) => ({ name, label, type: 'textarea', rows: 5, wide: true, optional: true, maxLength: 3000 }))] },
            { title: 'Only for us', fields: [{ name: 'health', label: 'How the project is doing', options: HEALTH, hint: 'Not part of the text for the client' }] },
          ]}
        />
      )}
      {updates.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {updates.map((u) => (
            <li key={u._id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{formatDay(u.day)}<span className="block text-[13px] font-normal text-ink-3">{u.by?.name}</span></p>
                <div className="flex items-center gap-1"><StatusBadge status={u.health} /><button type="button" onClick={() => copy(u)} className="btn-quiet btn-sm"><Copy size={14} strokeWidth={1.5} /> Copy</button>{can.run && <IconButton icon={Trash2} label="Delete update" disabled={busy} onClick={() => remove(u)} />}</div>
              </div>
              <p className="mt-2 max-w-2xl whitespace-pre-line break-words">{u.summary}</p>
              {PARTS.filter(([key]) => u[key]).map(([key, label]) => <div key={key} className="mt-3"><p className="text-[13px] text-ink-3">{label}</p><p className="max-w-2xl whitespace-pre-line break-words text-ink-2">{u[key]}</p></div>)}
            </li>
          ))}
        </ul>
      ) : <Empty title="No updates yet" action={button}>A short weekly update keeps the client calm and saves you calls.</Empty>}
    </Card>
  );
}
