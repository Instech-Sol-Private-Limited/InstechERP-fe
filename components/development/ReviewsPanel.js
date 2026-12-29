'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExternalLink, Plus } from 'lucide-react';
import { reviewsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { dayText } from '../../lib/delivery';
import { REVIEW_GUIDE, REVIEW_LABELS, REVIEW_TONES, devLink } from '../../lib/development';
import { ROLE_LABELS } from '../../lib/nav';
import { shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading, Segmented } from '../ui';

function AskForm({ review, data, onClose, onSave }) {
  const reviewers = data.reviewers.filter((r) => r._id !== review.author?._id);
  const derive = (patch) => {
    if (!patch.task) return null;
    const task = data.tasks.find((t) => t._id === patch.task);
    return { project: task.project, title: task.title, ...(task.link && { link: task.link }) };
  };
  return (
    <RecordForm
      title={review._id ? 'Edit code review' : 'Ask for a code review'}
      description="It is answered by the end of the next working day"
      submitLabel={review._id ? 'Save changes' : 'Ask'}
      initial={{ project: review.project?._id || '', task: '', title: review.title || '', link: review.link || '', about: review.about || '', reviewer: review.reviewer?._id || '', ...(review.task && !review._id && { task: review.task, ...derive({ task: review.task }) }) }}
      derive={derive}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{
        fields: [
          !review._id && { name: 'project', label: 'Project', required: true, options: [['', 'Choose a project'], ...data.projects.map((p) => [p._id, p.name])], disabled: !!form.task },
          !review._id && { name: 'task', label: 'Task', options: [['', 'No task'], ...data.tasks.filter((t) => !form.project || t.project === form.project).map((t) => [t._id, t.title])] },
          { name: 'title', label: 'What changes', required: true, wide: true, maxLength: 200 },
          { name: 'link', label: 'Link to the code', required: true, wide: true, maxLength: 500, placeholder: 'https://', hint: 'The pull request, the branch or the theme. Small changes are reviewed faster and better.' },
          { name: 'reviewer', label: 'Who reviews it', required: true, wide: true, options: [['', 'Choose a person'], ...reviewers.map((r) => [r._id, `${r.name}, ${r.designation || ROLE_LABELS[r.role]}`])] },
          { name: 'about', label: 'What they should know', type: 'textarea', wide: true, optional: true, maxLength: 2000, placeholder: 'Why it is done this way, how you tested it, where to look closely' },
        ],
      }]}
    />
  );
}

function Review({ review: r, busy, run, onEdit }) {
  const confirm = useConfirm();
  const answered = r.rounds.filter((x) => x.answeredAt);
  const approve = async () => {
    const note = await confirm({ title: 'Approve this code?', body: 'You looked at it yourself, and it can go live.', action: 'Approve', danger: false, input: { label: 'Something to say? (optional)' } });
    if (note !== null) run(() => reviewsAPI.answer(r._id, { ok: true, note }), 'Approved');
  };
  const change = async () => {
    const note = await confirm({ title: 'What has to change?', body: 'Say what and why. Mark small things that can also stay as they are.', action: 'Ask for changes', danger: false, input: { label: 'Changes', required: true } });
    if (note) run(() => reviewsAPI.answer(r._id, { ok: false, note }), 'Sent back');
  };
  const cancel = async () => {
    if (await confirm({ title: 'Cancel this code review?', body: r.title, action: 'Cancel review' })) run(() => reviewsAPI.cancel(r._id), 'Cancelled');
  };
  const open = ['waiting', 'changes'].includes(r.status);
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="break-words font-medium">{r.title}</p>
          <p className="text-[13px] text-ink-3">{r.project.name}, {r.author?.name || 'Former colleague'} asks {r.reviewer?.name || 'a former colleague'}{r.status === 'waiting' && <>, <span className={r.late ? 'text-bad' : ''}>answer by {dayText(r.answerBy)}</span></>}{r.closedAt && `, ${shortDate(r.closedAt)}`}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">{r.late && <Badge tone="bad" dot>Late</Badge>}<Badge tone={REVIEW_TONES[r.status]} dot>{REVIEW_LABELS[r.status]}</Badge></div>
      </div>
      {r.about && <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-ink-2">{r.about}</p>}
      {answered.length > 0 && (
        <ul className="mt-3 max-w-2xl space-y-2">
          {answered.filter((x) => x.note || x.ok).map((x) => <li key={x.answeredAt} className={`whitespace-pre-line break-words rounded-lg px-3 py-2 ${x.ok ? 'bg-brand-tint text-brand' : 'bg-warn-tint text-warn'}`}>{x.by?.name || 'Former colleague'} {x.ok ? `approved it${x.note ? `: ${x.note}` : ''}` : `asked for changes: ${x.note}`}</li>)}
        </ul>
      )}
      {r.canAnswer && r.forMe && <details className="mt-3 max-w-2xl"><summary className="link cursor-pointer text-[13px]">What to look at</summary><ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">{REVIEW_GUIDE.map((g) => <li key={g}>{g}</li>)}</ul></details>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href={r.link} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">Open the code <ExternalLink size={14} strokeWidth={1.5} /></a>
        {r.canAnswer && <><button type="button" disabled={busy} onClick={approve} className="btn-primary btn-sm">Approve</button><button type="button" disabled={busy} onClick={change} className="btn-secondary btn-sm">Ask for changes</button></>}
        {r.canChange && r.status === 'changes' && <button type="button" disabled={busy} onClick={() => run(() => reviewsAPI.again(r._id), 'Asked again')} className="btn-primary btn-sm">Changed, review again</button>}
        {r.canChange && open && <><button type="button" onClick={onEdit} className="btn-quiet btn-sm">Edit</button><button type="button" disabled={busy} onClick={cancel} className="btn-quiet btn-sm">Cancel</button></>}
      </div>
    </li>
  );
}

const SHOW = [['open', 'Open'], ['mine', 'Mine'], ['closed', 'Closed']];
const FILTERS = { open: (r) => ['waiting', 'changes'].includes(r.status), mine: (r) => r.mine || r.forMe, closed: (r) => ['approved', 'cancelled'].includes(r.status) };

export default function ReviewsPanel() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, failed, busy, load, run } = useRecords(reviewsAPI.list);
  const [show, setShow] = useState('open');
  const [editing, setEditing] = useState(null);
  const one = params.get('open');
  const task = params.get('task');
  // "Ask for a code review" on a task opens the form straight away.
  useEffect(() => {
    if (!task || !data) return;
    if (data.canAsk && data.tasks.some((t) => t._id === task)) setEditing({ task });
    router.replace(devLink('reviews'), { scroll: false });
  }, [task, data, router]);
  if (failed) return <LoadError what="the code reviews" onRetry={load} />;
  if (!data) return <PageLoading />;
  // What waits for you comes first.
  const rows = data.reviews.filter((r) => (one ? r._id === one : FILTERS[show](r))).sort((a, b) => b.forMe - a.forMe || b.late - a.late);
  const add = data.canAsk && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Ask for a review</button>;
  return (
    <>
      {editing && <AskForm review={editing} data={data} onClose={() => setEditing(null)} onSave={(form) => run(() => (editing._id ? reviewsAPI.update(editing._id, form) : reviewsAPI.create(form)), editing._id ? 'Saved' : 'Asked')} />}
      <PageHeader title="Code reviews" description="A second pair of eyes on every change, before anyone else sees it" actions={add} />
      <div className="space-y-4">
        {one ? <Link href={devLink('reviews')} className="link">Show all code reviews</Link> : <Segmented label="Which reviews" items={SHOW} value={show} onChange={setShow} />}
        <Card flush>
          {rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <Review key={r._id} review={r} busy={busy} run={run} onEdit={() => setEditing(r)} />)}</ul> : <Empty title={one ? 'This review is not here any more' : show === 'closed' ? 'Nothing closed in the last 60 days' : 'No code waiting for a review'}>{!one && show !== 'closed' && 'Ask a colleague when your change is ready. They answer by the end of the next working day.'}</Empty>}
        </Card>
      </div>
    </>
  );
}
