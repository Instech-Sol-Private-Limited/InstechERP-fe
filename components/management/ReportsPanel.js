'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Circle, Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { managementAPI } from '../../lib/api';
import { dayText, projectLink } from '../../lib/delivery';
import { KIND_NAMES, KIND_TONES } from '../../lib/management';
import { ROLE_LABELS } from '../../lib/nav';
import { formatMoment } from '../../lib/people';
import RecordForm from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, Tabs } from '../ui';
import Figures from './Figures';
import ReportForm from './ReportForm';

const TEAMS = { hr: 'HR', accountant: 'Accounts', project_manager: 'all project managers' };
const receiver = (r) => r.person?.name || TEAMS[r.to] || `the ${ROLE_LABELS[r.to]}`;

function State({ report: r }) {
  if (r.status === 'read') return <Badge>For information</Badge>;
  if (r.status === 'done') return <Badge tone={r.decision === 'no' ? 'bad' : 'good'} dot>{r.decision === 'yes' ? 'Yes' : r.decision === 'no' ? 'No' : 'Done'}</Badge>;
  return <Badge tone={r.yours ? 'warn' : 'plain'} dot>{r.yours ? 'Waits for you' : `Waits for ${r.waiting === 'from' ? r.by?.name || 'whoever wrote it' : receiver(r)}`}</Badge>;
}

const Due = ({ report: r }) => r.status === 'open' && r.due && <span className={`text-[13px] ${r.late ? 'font-medium text-bad' : 'text-ink-3'}`}>{r.late ? 'Answer was needed by' : 'Answer needed by'} {dayText(r.due)}</span>;

function Report({ report: r, busy, run, onClose, onAnswer, onTask }) {
  const act = async (call, message, leave) => (await run(call, message)) && leave();
  return (
    <SidePanel
      title={r.title}
      onClose={onClose}
      footer={(leave) => (
        <>
          {r.can.task && r.status !== 'read' && <button type="button" onClick={onTask} className="btn-quiet">Give somebody a task</button>}
          {(r.can.answer || r.mine) && <button type="button" onClick={() => onAnswer('')} className="btn-secondary">{r.status === 'done' ? 'Open again' : r.mine ? 'Add something' : 'Answer'}</button>}
          {r.status === 'open' && r.kind === 'decision' && r.can.answer ? (
            <>
              <button type="button" onClick={() => onAnswer('no')} className="btn-secondary">No</button>
              <button type="button" disabled={busy} onClick={() => act(() => managementAPI.reply(r._id, { decision: 'yes' }), 'You said yes', leave)} className="btn-primary">Yes</button>
            </>
          ) : r.can.finish && <button type="button" disabled={busy} onClick={() => act(() => managementAPI.done(r._id), 'Done', leave)} className="btn-primary">Done</button>}
        </>
      )}
    >
      <div className="flex flex-wrap items-center gap-2"><Badge tone={KIND_TONES[r.kind]}>{KIND_NAMES[r.kind]}</Badge><State report={r} /><Due report={r} /></div>
      <p className="mt-3 text-[13px] text-ink-3">{r.by?.name || 'A former user'} to {receiver(r)}, {formatMoment(r.createdAt)}</p>
      {r.project && <p className="mt-1 text-[13px]">Project: {r.project.opens ? <Link href={projectLink(r.project._id)} className="link">{r.project.name}</Link> : r.project.name}</p>}
      {r.text && <p className="mt-4 whitespace-pre-wrap break-words">{r.text}</p>}
      {r.figures.length > 0 && <div className="mt-5 rounded-lg bg-canvas px-4 py-3"><p className="mb-2 font-medium">Numbers on {dayText(r.createdAt)}</p><Figures rows={r.figures} /></div>}
      {r.tasks.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2 font-semibold">Tasks from this</h3>
          <ul className="space-y-2">
            {r.tasks.map((t) => {
              const done = t.status === 'done';
              const Icon = done ? CheckCircle2 : Circle;
              return <li key={t._id} className="flex gap-2.5"><Icon size={18} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${done ? 'text-brand' : 'text-ink-3'}`} /><span className="min-w-0 break-words">{t.title}<span className="block text-[13px] text-ink-3">{[t.assignees.map((a) => a.name).join(', '), done ? 'done' : t.status === 'cancelled' ? 'cancelled' : t.dueDate && `by ${dayText(t.dueDate)}`].filter(Boolean).join(', ')}</span></span></li>;
            })}
          </ul>
        </section>
      )}
      {r.replies.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2 font-semibold">Answers</h3>
          <ol className="space-y-3 border-l-2 border-line pl-4">
            {r.replies.map((a, i) => (
              <li key={i}>
                {a.decision && <Badge tone={a.decision === 'yes' ? 'good' : 'bad'}>{a.decision === 'yes' ? 'Yes' : 'No'}</Badge>}
                {a.text && <p className="whitespace-pre-wrap break-words">{a.text}</p>}
                <p className="text-[13px] text-ink-3">{a.by?.name || 'A former user'}, {formatMoment(a.at)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </SidePanel>
  );
}

// What managers report to the Operations Manager or the Super Admin, and ask each other.
export default function ReportsPanel() {
  const { user } = useAuth();
  const { data, failed, busy, load, run } = useRecords(managementAPI.list);
  const router = useRouter();
  const openId = useSearchParams().get('open');
  const [show, setShow] = useState('open');
  const [writing, setWriting] = useState(false);
  const [answering, setAnswering] = useState(null);
  const [tasking, setTasking] = useState(null);
  useAddParam(() => setWriting(true));
  const title = 'Reports and requests';
  if (failed) return <LoadError what="the reports" onRetry={load} />;
  if (!data) return <Card><Loading /></Card>;

  const tests = { open: (r) => r.status === 'open', read: (r) => r.status === 'read', done: (r) => r.status === 'done' };
  const rows = data.reports.filter(tests[show]).sort((a, b) => (show === 'open' ? b.yours - a.yours || a.due.localeCompare(b.due) : 0));
  const opened = data.reports.find((r) => r._id === openId);
  const open = (id) => router.push(id ? `/management?open=${id}` : '/management', { scroll: false });
  const canWrite = data.receivers.length > 0;
  return (
    <>
      <PageHeader title={title} description={user.role === 'superadmin' ? 'What your managers report, and what they ask each other' : 'Tell the Operations Manager or the Super Admin, or ask another department'} actions={canWrite && <button type="button" onClick={() => setWriting(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> {data.receivers.some((r) => r.up) ? 'New report or request' : 'New request'}</button>} />
      <Tabs label="Which reports" className="mb-6" value={show} onChange={setShow} items={[['open', 'Open'], ['read', 'For information'], ['done', 'Done']].map(([id, label]) => [id, label, data.reports.filter(tests[id]).length])} />
      <Card flush>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r._id}>
                <button type="button" onClick={() => open(r._id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-canvas">
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block break-words font-medium">{r.title}</span>
                    <span className="block text-[13px] text-ink-3">{[`${r.by?.name || 'A former user'} to ${receiver(r)}`, r.project?.name, dayText(r.createdAt)].filter(Boolean).join(', ')}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2"><Due report={r} /><Badge tone={KIND_TONES[r.kind]}>{KIND_NAMES[r.kind]}</Badge>{r.status !== 'read' && <State report={r} />}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <Empty title={{ open: 'Nothing is open', read: 'No updates or notes', done: 'Nothing finished yet' }[show]}>{show === 'open' && canWrite && 'Report a problem, ask for a decision, or ask another department for something.'}</Empty>}
      </Card>
      {opened && !answering && !tasking && <Report key={opened._id} report={opened} busy={busy} run={run} onClose={() => open(null)} onAnswer={(decision) => setAnswering({ report: opened, decision })} onTask={() => setTasking(opened)} />}
      {writing && <ReportForm from={data} run={run} onClose={() => setWriting(false)} />}
      {answering && (
        <RecordForm
          title={answering.decision === 'no' ? 'Say no' : answering.report.status === 'done' ? 'Open it again' : 'Answer'}
          description={answering.report.title}
          submitLabel={answering.decision === 'no' ? 'Send no' : 'Send'}
          initial={{ text: '', done: false }}
          onClose={() => setAnswering(null)}
          onSave={(f) => run(() => managementAPI.reply(answering.report._id, { ...f, decision: answering.decision || undefined }), 'Sent')}
          sections={[{ fields: [
            { name: 'text', label: answering.decision === 'no' ? 'Why, and what should change' : 'Your message', type: 'textarea', required: true, wide: true, maxLength: 2000, ai: { original: `${answering.report.title}\n${answering.report.text || ''}` } },
            !answering.decision && answering.report.can.answer && answering.report.status === 'open' && { name: 'done', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.done} onChange={(e) => set({ done: e.target.checked })} /> This finishes it</label> },
          ].filter(Boolean) }]}
        />
      )}
      {tasking && (
        <RecordForm
          title="Give somebody a task"
          description="It goes on their to-do list. They do not see this report"
          submitLabel="Give task"
          initial={{ title: '', details: '', person: '', due: '' }}
          onClose={() => setTasking(null)}
          onSave={(f) => run(() => managementAPI.task(tasking._id, f), 'Task given')}
          sections={[{ fields: [
            { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
            { name: 'person', label: 'Who', required: true, options: [['', 'Choose'], ...data.staff.map((s) => [s._id, `${s.name}, ${ROLE_LABELS[s.role]}`])] },
            { name: 'due', label: 'By', type: 'date', optional: true, min: data.today },
            { name: 'details', label: 'Details', type: 'textarea', optional: true, wide: true, maxLength: 2000 },
          ] }]}
        />
      )}
    </>
  );
}
