'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { releasesAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { dayText } from '../../lib/delivery';
import { RELEASE_KINDS, RELEASE_LABELS, RELEASE_TONES, devLink } from '../../lib/development';
import { formatMoment, plural } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, StatusBadge } from '../ui';

const openProblem = (r) => !!r.problem?.at && !r.problem.solvedAt;
const Status = ({ release: r }) => (openProblem(r) ? <Badge tone="bad" dot>Live, with a problem</Badge> : <Badge tone={RELEASE_TONES[r.status]} dot>{RELEASE_LABELS[r.status]}</Badge>);

function ReleaseForm({ release: r, data, onClose, onSave }) {
  const chosen = (r.tasks || []).map((t) => t._id);
  const tasksOf = (project) => [...(r.tasks || []).map((t) => ({ ...t, project })), ...data.tasks.filter((t) => t.project === project && !chosen.includes(t._id))];
  return (
    <RecordForm
      title={r._id ? 'Edit release' : 'Prepare a release'}
      description="The project manager says yes before it goes live"
      submitLabel={r._id ? 'Save changes' : 'Save'}
      initial={{ project: r.project?._id || (data.projects.length === 1 ? data.projects[0]._id : ''), version: r.version || '', kind: r.kind || 'planned', plannedFor: r.plannedFor || '', tasks: chosen, notes: r.notes || '', rollback: r.rollback || '' }}
      derive={(patch) => (patch.project ? { tasks: [] } : null)}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const tasks = tasksOf(form.project);
        return [
          { fields: [
            !r._id && { name: 'project', label: 'Project', required: true, wide: true, options: [['', 'Choose a project'], ...data.projects.map((p) => [p._id, p.name])] },
            { name: 'version', label: 'Version or name', required: true, maxLength: 60, placeholder: '1.4 or New checkout' },
            { name: 'plannedFor', label: 'Planned for', type: 'date', optional: true },
            { name: 'kind', label: 'Kind', wide: true, options: RELEASE_KINDS, hint: form.kind === 'hotfix' ? 'The checklist may stay open, the way back may not' : undefined },
            { name: 'rollback', label: 'How to go back if it goes wrong', type: 'textarea', wide: true, optional: true, maxLength: 2000, placeholder: 'Publish the previous theme, or restore the backup from this morning' },
            { name: 'notes', label: 'What changes', type: 'textarea', wide: true, optional: true, maxLength: 4000, placeholder: 'In words the client understands' },
          ] },
          form.project && { title: 'Tasks in this release', fields: [{ name: 'tasks', wide: true, render: (f, set) => (tasks.length ? (
            <ul className="space-y-2">{tasks.map((t) => <li key={t._id}><label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={f.tasks.includes(t._id)} onChange={(e) => set({ tasks: e.target.checked ? [...f.tasks, t._id] : f.tasks.filter((x) => x !== t._id) })} /><span className="min-w-0 flex-1 break-words">{t.title}</span><StatusBadge status={t.status} /></label></li>)}</ul>
          ) : <p className="text-ink-3">No tasks that are not live yet.</p>) }] },
        ].filter(Boolean);
      }}
    />
  );
}

function ReleaseView({ release: r, data, busy, run, onEdit }) {
  const { user } = useAuth();
  const router = useRouter();
  const confirm = useConfirm();
  const { manages, canPrepare } = data;
  const act = (call, message) => run(call, message);
  const ask = async (options, call, message) => {
    const answer = await confirm({ danger: false, ...options });
    if (answer) act(() => call(answer), message);
  };
  const back = () => ask({ title: 'Send it back?', body: 'It can be changed and sent again.', action: 'Send back', input: { label: 'What has to change', required: true } }, (note) => releasesAPI.decide(r._id, { ok: false, note }), 'Sent back');
  const remove = async () => {
    if ((await confirm({ title: `Delete release ${r.version}?` })) && (await run(() => releasesAPI.delete(r._id), 'Deleted'))) router.replace(devLink('releases'));
  };
  const mine = r.preparedBy?._id === user?._id;
  const ready = !r.blockers.length;
  return (
    <>
      <PageHeader
        back={{ href: devLink('releases'), label: 'Releases' }}
        title={`${r.project.name} ${r.version}`}
        description={[r.kind === 'hotfix' && 'Hotfix', r.preparedBy && `prepared by ${r.preparedBy.name}`, r.approvedBy && `approved by ${r.approvedBy.name}`, r.status === 'live' ? `live since ${formatMoment(r.liveAt)}` : r.plannedFor && `planned for ${dayText(r.plannedFor)}`].filter(Boolean).join(', ')}
        actions={
          <>
            {canPrepare && r.status === 'draft' && <>{(mine || manages) && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}<button type="button" onClick={onEdit} className="btn-secondary">Edit</button><button type="button" disabled={busy || !ready} onClick={() => act(() => releasesAPI.send(r._id), 'Sent for approval')} className="btn-primary">Send for approval</button></>}
            {r.status === 'waiting' && (manages
              ? <><button type="button" disabled={busy} onClick={back} className="btn-secondary">Send back</button><button type="button" disabled={busy || !ready} onClick={() => ask({ title: 'Approve this release?', body: 'After this it can go live.', action: 'Approve' }, () => releasesAPI.decide(r._id, { ok: true }), 'Approved')} className="btn-primary">Approve</button></>
              : canPrepare && mine && <button type="button" disabled={busy} onClick={() => act(() => releasesAPI.withdraw(r._id), 'Taken back')} className="btn-secondary">Take back</button>)}
            {canPrepare && r.status === 'approved' && <>{manages && <button type="button" disabled={busy} onClick={back} className="btn-secondary">Stop it</button>}<button type="button" disabled={busy || !ready} onClick={() => ask({ title: 'Is it live?', body: 'You put it live and tested the main steps on the live site.', action: 'It is live' }, () => releasesAPI.live(r._id), 'Marked as live')} className="btn-primary">It is live</button></>}
            {canPrepare && r.status === 'live' && !r.problem?.at && <button type="button" disabled={busy} onClick={() => ask({ title: 'What broke?', body: 'Everybody makes mistakes. Say it at once, so it can be solved at once.', action: 'Report', input: { label: 'What goes wrong', required: true } }, (what) => releasesAPI.problem(r._id, what), 'Reported')} className="btn-secondary">Something broke</button>}
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {r.returnNote && r.status === 'draft' && <p className="break-words rounded-lg bg-warn-tint px-4 py-3 text-warn">Sent back: {r.returnNote}</p>}
          {r.problem?.at && (
            <Card title={r.problem.solvedAt ? 'There was a problem' : 'There is a problem'}>
              <p className="whitespace-pre-line break-words">{r.problem.what}</p>
              <p className="mt-1 text-[13px] text-ink-3">Reported {formatMoment(r.problem.at)}{r.problem.solvedAt && `, solved ${formatMoment(r.problem.solvedAt)} by ${r.problem.fix === 'rollback' ? 'going back to the previous version' : 'a fix'}`}</p>
              {canPrepare && !r.problem.solvedAt && <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => act(() => releasesAPI.solved(r._id, 'rollback'), 'Solved')} className="btn-secondary btn-sm">Solved, we went back</button><button type="button" disabled={busy} onClick={() => act(() => releasesAPI.solved(r._id, 'hotfix'), 'Solved')} className="btn-secondary btn-sm">Solved with a fix</button></div>}
            </Card>
          )}
          {!ready && <Card title="Before it can go live"><ul className="list-disc space-y-1.5 pl-5">{r.blockers.map((b) => <li key={b}>{b}</li>)}</ul></Card>}
          <Card title="What changes">{r.notes ? <p className="whitespace-pre-line break-words">{r.notes}</p> : <p className="text-ink-3">Not written down.</p>}</Card>
          <Card title="Tasks" flush>{r.tasks.length ? <ul className="divide-y divide-line border-t border-line">{r.tasks.map((t) => <li key={t._id} className="flex items-start justify-between gap-4 px-5 py-3"><span className="min-w-0 break-words">{t.title}</span><StatusBadge status={t.status} /></li>)}</ul> : <p className="px-5 pb-5 text-ink-3">No tasks were chosen.</p>}</Card>
        </div>
        <div className="space-y-6">
          <Card title="Status"><Status release={r} /></Card>
          <Card title="Checklist"><ul className="space-y-2.5">{r.checks.map((c) => <li key={c._id}><label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" disabled={busy || !canPrepare || r.status !== 'draft'} checked={!!c.by} onChange={(e) => act(() => releasesAPI.check(r._id, c._id, e.target.checked))} /><span className="min-w-0">{c.title}{c.by && <span className="block text-[13px] text-ink-3">{c.by.name}</span>}</span></label></li>)}</ul></Card>
          <Card title="How to go back">{r.rollback ? <p className="whitespace-pre-line break-words">{r.rollback}</p> : <p className="text-warn">Not written down yet.</p>}</Card>
          <Card title="Test runs">{r.runs.length ? <ul className="space-y-2">{r.runs.map((t) => <li key={t._id} className="flex items-center justify-between gap-3"><button type="button" onClick={() => router.push(`${devLink('testing', t._id)}&project=${r.project._id}`)} className="link min-w-0 break-words text-left">{t.title}</button><span className="shrink-0 text-[13px] text-ink-3">{t.finishedAt ? 'Finished' : 'Going on'}</span></li>)}</ul> : <p className="text-ink-3">None yet. A test run under Testing can be linked to this release.</p>}</Card>
        </div>
      </div>
    </>
  );
}

export default function ReleasesPanel() {
  const id = useSearchParams().get('open');
  const router = useRouter();
  const { data, failed, busy, load, run } = useRecords(releasesAPI.list);
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="the releases" onRetry={load} />;
  if (!data) return <PageLoading />;
  const save = async (form) => {
    if (editing._id) return run(() => releasesAPI.update(editing._id, form), 'Saved');
    const res = await releasesAPI.create(form);
    await load();
    router.push(devLink('releases', res.data.data._id));
    return true;
  };
  const form = editing && <ReleaseForm release={editing} data={data} onClose={() => setEditing(null)} onSave={save} />;
  const release = id && data.releases.find((r) => r._id === id);
  if (release) return <>{form}<ReleaseView release={release} data={data} busy={busy} run={run} onEdit={() => setEditing(release)} /></>;
  const add = data.canPrepare && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Prepare a release</button>;
  return (
    <>
      {form}
      <PageHeader title="Releases" description="Every version that goes live: what is in it, who approved it, and how to go back" actions={add} />
      <Card flush>
        <DataTable
          label="Releases"
          rows={data.releases}
          empty={<Empty title={id ? 'This release is not here any more' : 'No releases yet'} action={add}>Small releases that go out often break less, and are easier to take back.</Empty>}
          columns={[
            { label: 'Release', cell: (r) => <span className="block min-w-0"><button type="button" onClick={() => router.push(devLink('releases', r._id))} className="stretch break-words text-left font-medium">{r.version}</button><span className="block text-[13px] text-ink-3">{r.project.name}{r.kind === 'hotfix' && ', hotfix'}</span></span> },
            { label: 'Tasks', right: true, cell: (r) => r.tasks.length },
            { label: 'When', cell: (r) => (r.status === 'live' ? formatMoment(r.liveAt) : r.plannedFor ? <span className={r.plannedFor < data.today ? 'text-bad' : ''}>{dayText(r.plannedFor)}</span> : '—') },
            { label: 'Still to do', cell: (r) => (r.status === 'live' ? '—' : r.blockers.length ? plural(r.blockers.length, 'thing') : 'Nothing') },
            { label: 'Status', cell: (r) => <Status release={r} /> },
          ]}
        />
      </Card>
    </>
  );
}
