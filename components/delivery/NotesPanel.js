'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { notesAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { NOTE_KINDS, SIDES, dayText, projectLink } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, Tabs } from '../ui';
import NoteForm from './NoteForm';

const TONES = { client: 'info', blocker: 'bad', request: 'warn', note: 'plain' };

function Note({ note: n, today, busy, act, onReply, showProject }) {
  const late = n.status === 'open' && n.due && n.due < today;
  const waiting = n.waiting === 'from' ? n.by?.name : n.person?.name || SIDES[n.to];
  const about = n.project && showProject ? <Link href={projectLink(n.project._id, 'notes')} className="link">{n.project.name}</Link> : n.lead ? <Link href={`/bd?tab=leads&open=${n.lead._id}`} className="link">{n.lead.clientName}</Link> : null;
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TONES[n.kind]}>{labelOf(NOTE_KINDS, n.kind)}</Badge>
        {n.status === 'open' && <Badge tone={n.yours ? 'warn' : 'plain'} dot>{n.yours ? 'Waits for you' : `Waits for ${waiting}`}</Badge>}
        {n.status === 'done' && <Badge tone="good" dot>Done {dayText(n.doneOn)}{n.doneBy?.name && `, ${n.doneBy.name}`}</Badge>}
        {n.due && n.status === 'open' && <span className={`text-[13px] ${late ? 'text-bad' : 'text-ink-3'}`}>Needed by {dayText(n.due)}</span>}
        {about && <span className="text-[13px]">{about}</span>}
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words">{n.text}</p>
      <p className="mt-0.5 text-[13px] text-ink-3">{n.by?.name} to {n.person?.name || SIDES[n.to]}, {dayText(n.createdAt)}</p>
      {n.replies.length > 0 && (
        <ol className="mt-3 space-y-2 border-l-2 border-line pl-4">
          {n.replies.map((r, i) => <li key={i}><p className="whitespace-pre-wrap break-words">{r.text}</p><p className="text-[13px] text-ink-3">{r.by?.name}, {dayText(r.day)}</p></li>)}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onReply} className="btn-secondary btn-sm">{n.status === 'done' ? 'Open again' : 'Answer'}</button>
        {n.can.pass && <button type="button" disabled={busy} onClick={() => act(() => notesAPI.pass(n._id), 'Passed on')} className="btn-secondary btn-sm">Pass to {n.project.bd?.name || 'the BD'}</button>}
        {n.can.finish && <button type="button" disabled={busy} onClick={() => act(() => notesAPI.done(n._id), 'Done')} className="btn-primary btn-sm">Done</button>}
      </div>
    </li>
  );
}

// Notes and requests, of one project (`project` is its id) or everything somebody may see. `onChanged` refreshes the project.
export default function NotesPanel({ project, onChanged }) {
  const { data, failed, busy, load, run } = useRecords(() => notesAPI.list(project));
  const [show, setShow] = useState('open');
  const [writing, setWriting] = useState(false);
  const [replying, setReplying] = useState(null);
  useAddParam(() => setWriting(true), !project);
  if (failed) return <LoadError what="the notes" onRetry={load} />;
  if (!data) return <Card><Loading /></Card>;
  const act = async (call, message) => {
    const done = await run(call, message);
    onChanged?.();
    return done;
  };
  const tests = { open: (n) => n.status === 'open', note: (n) => n.status === 'read', done: (n) => n.status === 'done' };
  const rows = data.notes.filter(tests[show]).sort((a, b) => (show === 'open' ? b.yours - a.yours : 0));
  const add = <button type="button" onClick={() => setWriting(true)} className={project ? 'btn-primary btn-sm' : 'btn-primary'}><Plus size={16} strokeWidth={1.5} /> New request</button>;
  const tabs = <Tabs label="Which notes" className={project ? '' : 'mb-6'} value={show} onChange={setShow} items={[['open', 'Open'], ['note', 'For information'], ['done', 'Done']].map(([id, label]) => [id, label, data.notes.filter(tests[id]).length])} />;
  const list = rows.length
    ? <ul className="divide-y divide-line">{rows.map((n) => <Note key={n._id} note={n} today={data.today} busy={busy} act={act} onReply={() => setReplying(n)} showProject={!project} />)}</ul>
    : <Empty title={{ open: 'Nothing is open', note: 'No notes', done: 'Nothing finished yet' }[show]}>{show === 'open' && 'Ask for something from the client, say what holds the work up, or leave a note.'}</Empty>;
  return (
    <>
      {writing && <NoteForm from={data} about={project ? { project: data.projects[0] } : null} run={act} onClose={() => setWriting(false)} />}
      {replying && (
        <RecordForm
          title={replying.status === 'done' ? 'Open it again' : 'Answer'}
          description={replying.text.slice(0, 200)}
          submitLabel="Send"
          initial={{ text: '', done: false }}
          onClose={() => setReplying(null)}
          onSave={(f) => act(() => notesAPI.reply(replying._id, f), 'Sent')}
          sections={[{ fields: [
            { name: 'text', label: 'Your answer', type: 'textarea', required: true, wide: true, maxLength: 2000 },
            replying.can.finish && { name: 'done', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.done} onChange={(e) => set({ done: e.target.checked })} /> This finishes it</label> },
          ].filter(Boolean) }]}
        />
      )}
      {project ? (
        <Card title="Notes and requests" description="Between BD, the BD Manager and the project manager" action={add} flush><div className="px-5 py-4">{tabs}</div>{list}</Card>
      ) : (
        <>
          <PageHeader title="Requests" description="Notes and requests between BD, the BD Manager and the project managers" actions={add} />
          {tabs}
          <Card flush>{list}</Card>
        </>
      )}
    </>
  );
}
