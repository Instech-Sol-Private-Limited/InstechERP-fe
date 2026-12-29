'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { recruitmentAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { EMPLOYMENT_TYPES, HIRE_REASONS, SOURCES, STAGES, nameIn } from '../../lib/hr';
import { formatDay, plural } from '../../lib/people';
import { hasFullAccess, runsHr } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, StatusBadge, Tabs } from '../ui';
import CandidateView from './recruitment/CandidateView';
import { CandidateForm, OpeningForm } from './recruitment/forms';

const ACTIVE = STAGES.map(([id]) => id);
const GROUPS = [['active', 'Hiring now', ['open', 'paused']], ['waiting', 'Requested', ['with_hr', 'with_operations']], ['done', 'Finished', ['filled', 'closed', 'rejected']]];

function CandidateCard({ candidate: c, base }) {
  const next = c.interviews.filter((i) => i.status === 'planned' && new Date(i.at) > new Date()).sort((a, b) => new Date(a.at) - new Date(b.at))[0];
  const yes = c.scorecards.filter((s) => ['yes', 'strong_yes'].includes(s.recommendation)).length;
  return (
    <li className="relative rounded-lg border border-line bg-surface p-3 transition-colors hover:border-ink-3">
      <Link href={`${base}&candidate=${c._id}`} className="stretch break-words font-medium">{c.name}</Link>
      <p className="text-[13px] text-ink-3">{nameIn(SOURCES, c.source)}</p>
      {next && <p className="mt-1 text-[13px] text-ink-2">{next.title}, {new Date(next.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>}
      {c.mustScore ? <p className="mt-2"><Badge tone="warn" dot>Your scorecard</Badge></p> : c.scorecards.length > 0 && <p className="mt-1 text-[13px] text-ink-2">{yes} of {plural(c.scorecards.length, 'interviewer')} would hire</p>}
    </li>
  );
}

function OpeningView({ opening: o, candidates, user, busy, run, load, base, onEdit }) {
  const confirm = useConfirm();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const isHr = runsHr(user);
  const final = hasFullAccess(user);
  const canAnswer = (o.status === 'with_hr' && isHr) || (o.status === 'with_operations' && final);
  const canEdit = isHr ? o.status !== 'filled' && o.status !== 'closed' : o.leads && o.status === 'with_hr';
  const finished = candidates.filter((c) => !ACTIVE.includes(c.stage));

  const turnDown = async () => {
    const comment = await confirm({ title: 'Turn down this request?', action: 'Turn down', input: { label: 'Reason (they see this)', required: true } });
    if (comment) run(() => recruitmentAPI.answerOpening(o._id, { approve: false, comment }), 'Request turned down');
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${o.title}?`, body: 'This cannot be undone.' }))) return;
    if (await run(() => recruitmentAPI.deleteOpening(o._id), 'Position deleted')) router.push(base);
  };
  const setStatus = (status, message) => run(() => recruitmentAPI.setOpeningStatus(o._id, status), message);
  const closeIt = async () => {
    if (await confirm({ title: 'Close this position?', body: 'Nobody new can be added. The candidates are kept.', action: 'Close position' })) setStatus('closed', 'Position closed');
  };

  return (
    <>
      {adding && <CandidateForm candidate={{}} user={user} onClose={() => setAdding(false)} onSave={async (data) => { await recruitmentAPI.createCandidate({ ...data, opening: o._id }); toast.success('Candidate added'); load(); }} />}
      <PageHeader
        title={o.title}
        back={{ href: base, label: 'All positions' }}
        description={[o.department, nameIn(EMPLOYMENT_TYPES, o.employmentType), o.location].filter(Boolean).join(', ')}
        actions={
          <>
            {!candidates.length && (isHr || canEdit) && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}
            {isHr && ['open', 'paused'].includes(o.status) && <button type="button" disabled={busy} onClick={closeIt} className="btn-quiet">Close</button>}
            {isHr && o.status === 'open' && <button type="button" disabled={busy} onClick={() => setStatus('paused', 'Position paused')} className="btn-quiet">Pause</button>}
            {canEdit && <button type="button" onClick={onEdit} className="btn-secondary">Edit</button>}
            {canAnswer && <button type="button" disabled={busy} onClick={turnDown} className="btn-secondary">Turn down</button>}
            {canAnswer && <button type="button" disabled={busy} onClick={() => run(() => recruitmentAPI.answerOpening(o._id, { approve: true }), final ? 'Position is open' : 'Sent to the Operations Manager')} className="btn-primary">{final ? 'Open position' : 'Send to Operations'}</button>}
            {((isHr && o.status === 'paused') || (final && ['filled', 'closed'].includes(o.status))) && <button type="button" disabled={busy} onClick={() => setStatus('open', 'Position is open')} className="btn-primary">Open again</button>}
            {o.status === 'open' && o.leads && <button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add candidate</button>}
          </>
        }
      />
      <div className="space-y-6">
        {(o.openedAt || candidates.length > 0) && (
          <section aria-label="Candidates" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STAGES.map(([id, label]) => {
              const list = candidates.filter((c) => c.stage === id);
              return (
                <div key={id} className="min-w-0 rounded-xl bg-ink/5 p-3">
                  <h2 className="mb-3 flex items-center justify-between px-1 text-[13px]">{label}<span className="text-ink-3">{list.length}</span></h2>
                  {list.length ? <ul className="space-y-2">{list.map((c) => <CandidateCard key={c._id} candidate={c} base={base} />)}</ul> : <p className="px-1 pb-1 text-[13px] text-ink-3">Nobody here</p>}
                </div>
              );
            })}
          </section>
        )}
        {finished.length > 0 && (
          <Card title="Hired, turned down and dropped out" flush>
            <ul className="divide-y divide-line border-t border-line">
              {finished.map((c) => (
                <li key={c._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0"><Link href={`${base}&candidate=${c._id}`} className="font-medium hover:underline">{c.name}</Link>{c.stageReason && <p className="break-words text-[13px] text-ink-3">{c.stageReason}</p>}</div>
                  <Badge tone={c.stage === 'hired' ? 'good' : 'plain'} dot>{{ hired: 'Hired', rejected: 'Turned down', withdrawn: 'Dropped out' }[c.stage]}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="About this position">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Status', <StatusBadge key="s" status={o.status} />],
              ['People needed', o.positions],
              ['Needed by', o.neededBy && formatDay(o.neededBy)],
              ['Asked by', o.requestedBy?.name],
              ['Manager', o.manager?.name],
              ['Reason', nameIn(HIRE_REASONS, o.reason)],
              o.salaryMax !== undefined && ['Monthly salary', o.salaryMin || o.salaryMax ? `PKR ${[o.salaryMin, o.salaryMax].filter(Boolean).map((n) => n.toLocaleString()).join(' to ')}` : null],
              ['Interviewers score', o.criteria.join(', ')],
            ].filter(Boolean).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words font-medium">{value || '—'}</dd></div>)}
          </dl>
          {o.answer && <p className="mt-5 rounded-lg bg-canvas px-4 py-3">{o.answeredBy?.name || 'Answer'}: {o.answer}</p>}
          {o.why && <><h3 className="mt-5">Why it is needed</h3><p className="mt-1 max-w-2xl whitespace-pre-line break-words text-ink-2">{o.why}</p></>}
          {o.description && <><h3 className="mt-5">Tasks and requirements</h3><p className="mt-1 max-w-2xl whitespace-pre-line break-words text-ink-2">{o.description}</p></>}
        </Card>
      </div>
    </>
  );
}

// HR and the managers use the same pages; what a manager may see and do is decided by the backend.
export default function RecruitmentPanel({ base }) {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(recruitmentAPI.list);
  const [options, setOptions] = useState({ managers: [], interviewers: [], departments: [], designations: [] });
  const [editing, setEditing] = useState(null);
  const [group, setGroup] = useState(null);
  useEffect(() => {
    recruitmentAPI.options().then((res) => setOptions(res.data.data)).catch(() => {});
  }, []);
  useAddParam(() => setEditing({}), !!data);

  if (failed) return <LoadError what="recruitment" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { openings, candidates } = data;
  const isHr = runsHr(user);
  const candidate = candidates.find((c) => c._id === params.get('candidate'));
  const opening = openings.find((o) => o._id === (candidate?.opening || params.get('open')));
  const shared = { user, busy, run, load, base };

  const save = async (form) => {
    if (editing._id) await recruitmentAPI.updateOpening(editing._id, form);
    else {
      const res = await recruitmentAPI.createOpening(form);
      router.push(`${base}&open=${res.data.data._id}`);
    }
    toast.success(editing._id ? 'Position updated' : hasFullAccess(user) ? 'Position is open' : isHr ? 'Sent to the Operations Manager' : 'Sent to HR');
    load();
    window.dispatchEvent(new Event('approvals-changed'));
  };
  const form = editing && (
    <>
      <OpeningForm opening={editing} options={options} user={user} onClose={() => setEditing(null)} onSave={save} />
      <datalist id="hiring-departments">{options.departments.map((d) => <option key={d} value={d} />)}</datalist>
    </>
  );
  if (candidate && opening) return <CandidateView key={candidate._id} candidate={candidate} opening={opening} options={options} {...shared} />;
  if (opening) return <>{form}<OpeningView key={opening._id} opening={opening} candidates={candidates.filter((c) => c.opening === opening._id)} {...shared} onEdit={() => setEditing(opening)} /></>;

  const toScore = candidates.filter((c) => c.mustScore && ACTIVE.includes(c.stage));
  const inGroup = (id) => openings.filter((o) => GROUPS.find(([g]) => g === id)[2].includes(o.status));
  const shownGroup = group || (GROUPS.find(([id]) => inGroup(id).length) || GROUPS[0])[0];
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> {isHr ? 'New position' : 'Request a position'}</button>;
  const count = (o, test) => candidates.filter((c) => c.opening === o._id && test(c.stage)).length;
  return (
    <>
      {form}
      <PageHeader title={isHr ? 'Recruitment' : 'Hiring'} description={isHr ? 'Every position, from the request to the first day' : 'Ask for people in your team, and score the candidates you interview'} actions={add} />
      <div className="space-y-6">
        {toScore.length > 0 && (
          <Card title="Waiting for your scorecard" flush>
            <ul className="divide-y divide-line border-t border-line">
              {toScore.map((c) => <li key={c._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div><p className="font-medium">{c.name}</p><p className="text-[13px] text-ink-3">{openings.find((o) => o._id === c.opening)?.title}</p></div><Link href={`${base}&candidate=${c._id}`} className="btn-secondary btn-sm">Open</Link></li>)}
            </ul>
          </Card>
        )}
        {openings.length ? (
          <>
            <Tabs label="Positions" value={shownGroup} onChange={setGroup} items={GROUPS.map(([id, label]) => [id, label, inGroup(id).length])} />
            <Card flush>
              <DataTable
                label="Positions"
                rows={inGroup(shownGroup)}
                columns={[
                  { label: 'Position', cell: (o) => <span><Link href={`${base}&open=${o._id}`} className="stretch font-medium hover:underline">{o.title}</Link><span className="block text-[13px] text-ink-3">{o.department || 'No department'}</span></span> },
                  { label: 'Manager', cell: (o) => o.manager?.name || '—' },
                  { label: 'Candidates', right: true, cell: (o) => count(o, (s) => ACTIVE.includes(s)) },
                  { label: 'Hired', right: true, cell: (o) => `${count(o, (s) => s === 'hired')} of ${o.positions}` },
                  { label: 'Needed by', cell: (o) => (o.neededBy ? formatDay(o.neededBy) : '—') },
                  { label: 'Status', cell: (o) => <StatusBadge status={o.status} /> },
                ]}
                empty={<Empty title="Nothing here" />}
              />
            </Card>
          </>
        ) : <Card flush><Empty title="No positions yet" action={add}>{isHr ? 'Add the first one, or wait for a manager to ask for someone.' : 'HR checks your request, and the Operations Manager opens the position.'}</Empty></Card>}
      </div>
    </>
  );
}
