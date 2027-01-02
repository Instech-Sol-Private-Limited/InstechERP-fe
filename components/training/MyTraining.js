'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { trainingAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { TRAINING_KINDS } from '../../lib/growth';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Card, Empty, LoadError, Loading } from '../ui';
import { Out, TrainingState, aboutTraining, certificateFields } from './parts';

// Own training: what is planned, what was asked for and what was learned.
export default function MyTraining({ asking, setAsking }) {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(trainingAPI.mine);
  const [finishing, setFinishing] = useState(null);
  if (failed) return <LoadError what="your training" onRetry={load} />;
  const takeBack = async (t) => {
    if (await confirm({ title: 'Take this back?', body: t.title, action: 'Take it back' })) run(() => trainingAPI.takeBack(t._id), 'Taken back');
  };
  const groups = data && [
    ['To do', data.filter((t) => ['planned', 'started'].includes(t.status)).sort((a, b) => (a.dueOn || '9999').localeCompare(b.dueOn || '9999'))],
    ['Waiting for an answer', data.filter((t) => ['asked', 'finished'].includes(t.status))],
    ['What you learned', data.filter((t) => t.status === 'confirmed').sort((a, b) => b.confirmedOn.localeCompare(a.confirmedOn))],
    ['Turned down', data.filter((t) => t.status === 'declined')],
  ].filter(([, rows]) => rows.length);
  return (
    <div className="space-y-6">
      {asking && (
        <RecordForm
          title="Ask for training"
          description="Your manager or HR answers. You see it here"
          submitLabel="Send"
          initial={{ title: '', kind: 'course', provider: '', link: '', why: '' }}
          onClose={() => setAsking(false)}
          onSave={async (form) => { await trainingAPI.ask(form); toast.success('Sent'); load(); }}
          sections={[{ fields: [
            { name: 'title', label: 'What you want to learn', required: true, wide: true, maxLength: 120, placeholder: 'React testing' },
            { name: 'kind', label: 'Kind', options: TRAINING_KINDS },
            { name: 'provider', label: 'Given by', optional: true, maxLength: 120, placeholder: 'Udemy, Coursera' },
            { name: 'link', label: 'Link', type: 'url', optional: true, wide: true, maxLength: 500, placeholder: 'https://' },
            { name: 'why', label: 'How it helps your work', type: 'textarea', required: true, wide: true, maxLength: 500 },
          ] }]}
        />
      )}
      {finishing && (
        <RecordForm
          title="Mark as finished"
          description={finishing.title}
          submitLabel="Finished"
          initial={{ certificateLink: finishing.certificateLink, certificateExpiresOn: finishing.certificateExpiresOn }}
          onClose={() => setFinishing(null)}
          onSave={async (form) => { await trainingAPI.finish(finishing._id, form); toast.success('Well done. Your manager or HR confirms it'); load(); }}
          sections={[{ fields: certificateFields }]}
        />
      )}
      {!data ? <Card flush><Loading /></Card> : !groups.length ? (
        <Card flush><Empty title="No training yet" action={<button type="button" onClick={() => setAsking(true)} className="btn-secondary">Ask for training</button>}>Courses, workshops and books that HR or your manager plans for you show up here.</Empty></Card>
      ) : groups.map(([title, rows]) => (
        <Card key={title} title={title} flush>
          <ul className="divide-y divide-line">
            {rows.map((t) => (
              <li key={t._id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="break-words font-medium">{t.title}</p>
                  <p className="break-words text-[13px] text-ink-3">{aboutTraining(t)}</p>
                  {t.note && <p className="mt-1.5 whitespace-pre-line break-words text-ink-2">{t.note}</p>}
                  {t.answer && t.status !== 'confirmed' && <p className="mt-1.5 break-words text-ink-2">{t.answeredBy?.name && t.status !== 'started' ? `${t.answeredBy.name}: ` : ''}{t.answer}</p>}
                  <p className="mt-1.5 flex flex-wrap gap-x-4 empty:hidden"><Out href={t.link}>Open the page</Out><Out href={t.certificateLink}>Certificate</Out></p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TrainingState training={t} />
                  {t.status === 'planned' && <button type="button" disabled={busy} onClick={() => run(() => trainingAPI.start(t._id), 'Started')} className="btn-secondary btn-sm">Start</button>}
                  {['planned', 'started'].includes(t.status) && <button type="button" disabled={busy} onClick={() => setFinishing(t)} className={`${t.status === 'started' ? 'btn-primary' : 'btn-quiet'} btn-sm`}>Finished</button>}
                  {t.status === 'asked' && <button type="button" disabled={busy} onClick={() => takeBack(t)} className="btn-quiet btn-sm">Take back</button>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
