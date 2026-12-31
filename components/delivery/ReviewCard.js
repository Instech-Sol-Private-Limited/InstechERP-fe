'use client';

import { useState } from 'react';
import { deliveryAPI } from '../../lib/api';
import { dayText } from '../../lib/delivery';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Card } from '../ui';

// What was typed wrong can be changed until the project manager accepts the project.
function CorrectForm({ data, onClose, onSave }) {
  const { project, money } = data;
  const hourly = money.type === 'hourly';
  return (
    <RecordForm
      title="Correct the project"
      submitLabel="Save changes"
      initial={{ name: project.name, clientName: project.clientName || '', clientEmail: money.clientEmail || '', price: (hourly ? money.hourlyRate : money.fixedAmount) ?? '', manager: project.projectManagers[0]?._id || '', startDate: project.startDate || '', deadline: project.deadline || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'name', label: 'Project name', required: true, wide: true, maxLength: 100 },
        { name: 'clientName', label: "Client's name", required: true, maxLength: 120 },
        { name: 'clientEmail', label: "Client's email", type: 'email', optional: true },
        { name: 'price', label: `${hourly ? 'Rate for an hour' : 'Total price'} in ${money.currency}`, type: 'number', required: true, hint: hourly ? undefined : 'Change the payments below to match it' },
        { name: 'manager', label: 'Project manager', options: [['', 'Operations chooses'], ...money.managers.map((m) => [m._id, m.name])] },
        { name: 'startDate', label: 'Starts', type: 'date', required: true },
        { name: 'deadline', label: 'Deadline', type: 'date', optional: true },
      ] }]}
    />
  );
}

// BD hands the project over. The project manager accepts it, or asks BD something first.
export default function ReviewCard({ id, data, busy, run }) {
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const { review, can, project, missing } = data;
  if (!['waiting', 'question'].includes(review)) return null;
  const { notes, sentBy, sentOn } = data.plan.review;
  const managed = project.projectManagers.length > 0;
  const names = project.projectManagers.map((m) => m.name).join(' and ');
  const send = (what, message) => (f) => run(() => deliveryAPI.review(id, { what, text: f?.text }), message);
  const accept = async () => {
    if (await confirm({ title: 'Accept this handover?', body: 'What is included is then fixed, and anything new goes through a scope change. BD is told that the work can start.', action: 'Accept', danger: false })) send('accept', 'Accepted. BD has been told')();
  };
  const title = review === 'question' ? 'BD has to answer a question' : managed ? `Waiting for ${names} to review the handover` : 'This project needs a project manager';
  const about = managed ? '' : ' Operations or BD chooses who runs it.';
  return (
    <Card
      title={title}
      description={`Handed over by ${sentBy?.name || 'BD'} on ${dayText(sentOn)}.${about}`}
      action={(
        <>
          {can.correct && <button type="button" onClick={() => setForm('correct')} className="btn-secondary btn-sm">{managed ? 'Correct the project' : 'Choose a project manager'}</button>}
          {can.correct && review === 'question' && <button type="button" onClick={() => setForm('answer')} className="btn-primary btn-sm">Answer</button>}
          {can.run && managed && review === 'waiting' && <button type="button" onClick={() => setForm('ask')} className="btn-secondary btn-sm">Ask BD</button>}
          {can.run && managed && <button type="button" disabled={busy} onClick={accept} className={review === 'question' ? 'btn-quiet btn-sm' : 'btn-primary btn-sm'}>Accept</button>}
        </>
      )}
      flush
    >
      {form === 'correct' && <CorrectForm data={data} onClose={() => setForm(null)} onSave={(f) => run(() => deliveryAPI.correct(id, f), 'Saved')} />}
      {form === 'ask' && <RecordForm title="Ask BD" submitLabel="Send the question" initial={{ text: '' }} onClose={() => setForm(null)} onSave={send('ask', 'Sent to BD')} sections={[{ fields: [{ name: 'text', label: 'What is unclear or missing', type: 'textarea', required: true, wide: true, maxLength: 2000 }] }]} />}
      {form === 'answer' && <RecordForm title="Answer the project manager" submitLabel="Send the answer" initial={{ text: '' }} onClose={() => setForm(null)} onSave={send('answer', 'Sent to the project manager')} sections={[{ fields: [{ name: 'text', label: 'Your answer', type: 'textarea', required: true, wide: true, maxLength: 2000, hint: 'Change the brief or the milestones first, if the answer changes them' }] }]} />}
      {missing.length > 0 && <p className="px-5 pb-5 text-ink-2"><span className="font-medium text-ink">Still missing:</span> {missing.join(', ')}</p>}
      {notes.length > 0 && (
        <ol className="divide-y divide-line border-t border-line">
          {notes.map((n, i) => <li key={i} className="px-5 py-3"><p className="whitespace-pre-wrap break-words">{n.text}</p><p className="mt-0.5 text-[13px] text-ink-3">{[dayText(n.day), n.by?.name].filter(Boolean).join(', ')}</p></li>)}
        </ol>
      )}
    </Card>
  );
}
