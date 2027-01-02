'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { employeesAPI, journeysAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { formatMoney } from '../../lib/currency';
import { runsAccounts } from '../../lib/roles';
import { ASSIGNEES, EXIT_REASONS, nameIn } from '../../lib/hr';
import { formatDay, localToday, plural, shortDate, toDateInput } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { useSignInDetails } from './SignInDetails';
import { Badge, Blocks, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, PageLoading, Person, Tabs } from '../ui';
import { DueBadge } from './MySteps';
import WelcomePanel from './WelcomePanel';
import OpenWork from './OpenWork';
import { SettlementBadge } from '../accounts/SettlementsPanel';

const TEXT = {
  onboarding: { title: 'Onboarding', about: 'From the signed letter to the end of probation', date: 'Joining date', start: 'Start onboarding', empty: 'Nobody is joining right now', help: 'It starts by itself when you hire a candidate. You can also start it for someone you added yourself.' },
  offboarding: { title: 'Offboarding', about: 'Handover, access, company property and the final settlement', date: 'Last working day', start: 'Start offboarding', empty: 'Nobody is leaving right now', help: 'Start it as soon as someone resigns or gets notice, so nothing is forgotten.' },
};
const progress = (j) => Math.round((j.steps.filter((s) => s.doneAt).length / j.steps.length) * 100);
const lateSteps = (j) => j.steps.filter((s) => !s.doneAt && s.due < localToday()).length;

function StartForm({ kind, journeys, onClose, onSave }) {
  const [people, setPeople] = useState(null);
  useEffect(() => {
    employeesAPI.list({ status: 'active' }).then((res) => setPeople(res.data.data)).catch(() => setPeople([]));
  }, []);
  if (!people) return null;
  const busy = new Set(journeys.filter((j) => j.status === 'active').map((j) => j.employee._id));
  const free = people.filter((p) => !busy.has(p._id));
  return (
    <RecordForm
      title={TEXT[kind].start}
      submitLabel="Start"
      initial={{ employee: '', date: '', reason: 'resigned', noticeDate: '', details: '' }}
      derive={(patch) => (patch.employee && kind === 'onboarding' ? { date: toDateInput(free.find((p) => p._id === patch.employee)?.dateOfJoining) } : null)}
      onClose={onClose}
      onSave={onSave}
      sections={[
        {
          fields: [
            { name: 'employee', label: 'Who', options: [['', 'Choose someone'], ...free.map((p) => [p._id, `${p.employeeName}${p.designation ? `, ${p.designation}` : ''}`])], required: true, wide: true },
            { name: 'date', label: TEXT[kind].date, type: 'date', required: true, wide: kind === 'onboarding' },
            ...(kind === 'offboarding' ? [
              { name: 'noticeDate', label: 'Notice given on', type: 'date', optional: true },
              { name: 'reason', label: 'Why they are leaving', options: EXIT_REASONS, wide: true },
              { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000, hint: 'Only HR and the Operations Manager see this' },
            ] : []),
          ],
        },
      ]}
    />
  );
}

const blankStep = { title: '', assignee: 'hr', due: '', note: '' };
function StepForm({ step, onClose, onSave }) {
  return (
    <RecordForm
      title={step._id ? 'Edit step' : 'Add step'}
      submitLabel={step._id ? 'Save changes' : 'Add step'}
      initial={{ ...blankStep, due: localToday(), ...step }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
        { name: 'assignee', label: 'Who does it', options: ASSIGNEES },
        { name: 'due', label: 'Due', type: 'date', required: true },
        step._id && { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500, hint: 'Whoever has this step can read it' },
      ].filter(Boolean) }]}
    />
  );
}

function Assets({ journey: j, busy, run }) {
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [spare, setSpare] = useState([]);
  useEffect(() => {
    if (adding) journeysAPI.spare().then((res) => setSpare(res.data.data)).catch(() => {});
  }, [adding]);
  const remove = async (a) => {
    if (await confirm({ title: `Delete ${a.name}?`, body: 'Only for something entered by mistake. If it came back, mark it as returned.' })) run(() => journeysAPI.deleteAsset(a._id), 'Item deleted');
  };
  return (
    <Card title="Company property" action={<button type="button" onClick={() => setAdding(true)} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add item</button>} flush>
      {adding && (
        <RecordForm
          title={`Give something to ${j.employee.employeeName}`}
          submitLabel="Add item"
          initial={{ equipment: '', name: '', tag: '', givenOn: localToday(), note: '' }}
          onClose={() => setAdding(false)}
          onSave={async (form) => { await journeysAPI.addAsset({ ...form, employee: j.employee._id }); toast.success('Item added'); run(async () => {}); }}
          sections={(form) => [{ fields: [
            spare.length > 0 && { name: 'equipment', label: 'What', wide: true, options: [['', 'Something that is not on the list yet'], ...spare.map((e) => [e._id, [e.name, e.tag].filter(Boolean).join(', ')])] },
            !form.equipment && { name: 'name', label: spare.length ? 'Name' : 'What', required: true, maxLength: 90, placeholder: 'Laptop' },
            !form.equipment && { name: 'tag', label: 'Serial number or label', optional: true, maxLength: 90 },
            { name: 'givenOn', label: 'Given on', type: 'date', required: true },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 300 },
          ] }]}
        />
      )}
      {j.assets.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {j.assets.map((a) => (
            <li key={a._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0"><p className="break-words font-medium">{a.name}</p><p className="break-words text-[13px] text-ink-3">{[a.tag, `given ${shortDate(a.givenOn)}`, a.note].filter(Boolean).join(', ')}</p></div>
              <div className="flex items-center gap-1">
                {a.returnedOn ? <Badge tone="good" dot>Returned {shortDate(a.returnedOn)}</Badge> : <button type="button" disabled={busy} onClick={() => run(() => journeysAPI.updateAsset(a._id, { returned: true }), 'Marked as returned')} className="btn-secondary btn-sm">Returned</button>}
                <IconButton icon={Trash2} label={`Delete ${a.name}`} disabled={busy} onClick={() => remove(a)} />
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty title="Nothing recorded">Laptop, phone, access card, SIM.</Empty>}
    </Card>
  );
}

function ExitInterview({ journey: j, run }) {
  const [open, setOpen] = useState(false);
  const saved = j.exit?.interview;
  return (
    <Card title="Exit interview" description="Only HR, the Operations Manager and the Super Admin can read this" action={<button type="button" onClick={() => setOpen(true)} className="btn-secondary btn-sm">{saved?.at ? 'Edit' : 'Write it down'}</button>}>
      {open && (
        <RecordForm
          title={`Exit interview with ${j.employee.employeeName}`}
          submitLabel="Save"
          initial={{ mainReason: '', liked: '', improve: '', wouldReturn: '', ...saved }}
          onClose={() => setOpen(false)}
          onSave={async ({ mainReason, liked, improve, wouldReturn }) => { await journeysAPI.exitInterview(j._id, { mainReason, liked, improve, wouldReturn }); toast.success('Exit interview saved'); run(async () => {}); }}
          sections={[{ fields: [
            { name: 'mainReason', label: 'The main reason for leaving', wide: true, required: true, maxLength: 300 },
            { name: 'liked', label: 'What went well here', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
            { name: 'improve', label: 'What should change', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
            { name: 'wouldReturn', label: 'Would they come back?', options: [['', 'Not asked'], ['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']], wide: true },
          ] }]}
        />
      )}
      {saved?.at ? (
        <dl className="space-y-3">
          {[['Main reason', saved.mainReason], ['What went well', saved.liked], ['What should change', saved.improve], ['Would they come back?', { yes: 'Yes', maybe: 'Maybe', no: 'No' }[saved.wouldReturn]]].map(([label, value]) => value && <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}
          <p className="text-[13px] text-ink-3">{[saved.by?.name, shortDate(saved.at)].filter(Boolean).join(', ')}</p>
        </dl>
      ) : <p className="text-ink-3">Ask why they are leaving, what went well and what should change. Do it a few days before the last day.</p>}
    </Card>
  );
}

// Accounts works it out; HR sees how far it is.
function SettlementCard({ settlement: s }) {
  const { user } = useAuth();
  return (
    <Card title="Final settlement" action={runsAccounts(user) && <Link href={`/accounts?tab=settlements${s ? `&open=${s._id}` : ''}`} className="link">{s ? 'Open' : 'Work it out'}</Link>}>
      {s ? <div className="flex flex-wrap items-center justify-between gap-3"><SettlementBadge status={s.status} /><span className="font-medium">{formatMoney(s.net, 'PKR')}{s.paidOn && <span className="block text-[13px] font-normal text-ink-3">{shortDate(s.paidOn)}</span>}</span></div> : <p className="text-ink-3">Accounts has not worked it out yet. The steps for it are ticked by themselves when they send, approve and pay it.</p>}
    </Card>
  );
}

function JourneyView({ journey: j, kind, busy, run }) {
  const confirm = useConfirm();
  const [step, setStep] = useState(null);
  const [dating, setDating] = useState(false);
  const active = j.status === 'active';
  const name = j.employee.employeeName;
  const leaving = kind === 'offboarding';
  const reached = j.date <= localToday();

  const saveStep = async ({ title, assignee, due, note }) => {
    await (step._id ? journeysAPI.updateStep(j._id, step._id, { title, assignee, due, note }) : journeysAPI.addStep(j._id, { title, assignee, due }));
    toast.success(step._id ? 'Step updated' : 'Step added');
    run(async () => {});
  };
  const removeStep = async (s) => {
    if (await confirm({ title: 'Remove this step?', body: s.title, action: 'Remove' })) run(() => journeysAPI.deleteStep(j._id, s._id), 'Step removed');
  };
  const left = async () => {
    if (await confirm({ title: `Mark ${name} as left?`, body: 'Their ERP login stops working now, and they no longer count as an active employee. Their records are kept.', action: 'Mark as left' })) run(() => journeysAPI.left(j._id), `${name} is marked as left`);
  };
  const cancel = async () => {
    if (await confirm({ title: `Stop this ${kind}?`, body: leaving ? 'For example because they are staying after all. They keep their access.' : 'The steps are no longer asked for.', action: 'Stop it' })) run(() => journeysAPI.cancel(j._id), 'Stopped');
  };

  return (
    <>
      {step && <StepForm step={step} onClose={() => setStep(null)} onSave={saveStep} />}
      {dating && (
        <RecordForm
          title={`Change the ${TEXT[kind].date.toLowerCase()}`}
          description="Open steps move by the same number of days"
          submitLabel="Save"
          initial={{ date: j.date, reason: j.exit?.reason || 'other', noticeDate: j.exit?.noticeDate || '', details: j.exit?.details || '', rehire: j.exit?.rehire || '' }}
          onClose={() => setDating(false)}
          onSave={async (form) => { await journeysAPI.update(j._id, leaving ? form : { date: form.date }); toast.success('Saved'); run(async () => {}); }}
          sections={[{ fields: [
            { name: 'date', label: TEXT[kind].date, type: 'date', required: true, disabled: !!j.leftAt },
            ...(leaving ? [
              { name: 'noticeDate', label: 'Notice given on', type: 'date', optional: true },
              { name: 'reason', label: 'Why they are leaving', options: EXIT_REASONS },
              { name: 'rehire', label: 'Would you hire them again?', options: [['', 'Not decided'], ['yes', 'Yes'], ['no', 'No']] },
              { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
            ] : []),
          ] }]}
        />
      )}
      <PageHeader
        title={name}
        back={{ href: `/hr?tab=${kind}`, label: TEXT[kind].title }}
        description={`${[j.employee.designation, j.employee.department].filter(Boolean).join(', ')}. ${TEXT[kind].date} ${formatDay(j.date)}`}
        actions={active && (
          <>
            {!j.leftAt && <button type="button" disabled={busy} onClick={cancel} className="btn-quiet">Stop</button>}
            <button type="button" onClick={() => setDating(true)} className="btn-secondary">{leaving ? 'Edit details' : 'Change date'}</button>
            {leaving && !j.leftAt && reached && <button type="button" disabled={busy} onClick={left} className="btn-primary">Mark as left</button>}
          </>
        )}
      />
      <div className="space-y-6">
        {!active && <p className="rounded-lg bg-brand-tint px-4 py-3 text-brand">{j.status === 'completed' ? `Completed on ${shortDate(j.finishedAt)}.` : `Stopped on ${shortDate(j.finishedAt)}.`}</p>}
        {active && leaving && !j.leftAt && <p className="rounded-lg bg-canvas px-4 py-3 text-ink-2 ring-1 ring-line">{reached ? 'Their last working day is here. Mark them as left to close their ERP login.' : 'On their last working day, a button here closes their ERP login. Other systems, such as email and GitHub, have their own steps below.'}</p>}
        {active && leaving && j.leftAt && <p className="rounded-lg bg-canvas px-4 py-3 text-ink-2 ring-1 ring-line">Left, and the ERP login is closed. This list finishes by itself once every step is done and all company property is back.</p>}
        <Card title="Steps" description={`${j.steps.filter((s) => s.doneAt).length} of ${j.steps.length} done`} action={active && <button type="button" onClick={() => setStep({})} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add step</button>} flush>
          <ul className="divide-y divide-line border-t border-line">
            {[...j.steps].sort((a, b) => a.due.localeCompare(b.due)).map((s) => (
              <li key={s._id} className="flex items-start gap-4 px-5 py-3">
                <input type="checkbox" aria-label={s.title} className="mt-1 h-4 w-4 shrink-0" checked={!!s.doneAt} disabled={busy || !active || !s.canTick} title={s.canTick ? undefined : `Only ${nameIn(ASSIGNEES, s.assignee)} can answer for this step`} onChange={(e) => run(() => journeysAPI.updateStep(j._id, s._id, { done: e.target.checked }))} />
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <div className="min-w-0 basis-64 sm:flex-1">
                    <p className={`break-words ${s.doneAt ? 'text-ink-3' : ''}`}>{s.title}</p>
                    <p className="text-[13px] text-ink-3">{nameIn(ASSIGNEES, s.assignee)}{s.assignee === 'manager' ? `, ${j.employee.manager?.name || 'no manager chosen'}` : ''}{s.doneAt ? `. ${s.bySystem ? 'Ticked by itself' : `Done by ${s.doneBy?.name || 'a former user'}`}, ${shortDate(s.doneAt)}` : ''}</p>
                    {s.note && <p className="mt-0.5 break-words text-[13px] text-ink-2">{s.note}</p>}
                  </div>
                  <DueBadge step={s} />
                </div>
                {active && <span className="-my-1 flex shrink-0"><IconButton icon={Pencil} label={`Edit step: ${s.title}`} disabled={busy} onClick={() => setStep(s)} /><IconButton icon={Trash2} label={`Remove step: ${s.title}`} disabled={busy} onClick={() => removeStep(s)} /></span>}
              </li>
            ))}
          </ul>
        </Card>
        <div className={`grid items-start gap-6 ${leaving ? 'lg:grid-cols-2' : ''}`}>
          {leaving && j.status !== 'cancelled' && <OpenWork journey={j} />}
          <Assets journey={j} busy={busy} run={run} />
          {leaving && j.access?.length > 0 && <Card title="Access to close" description="Operations closes it under Subscriptions"><ul className="space-y-1">{j.access.map((a) => <li key={a._id} className="break-words">{a.name}</li>)}</ul></Card>}
          {leaving && <ExitInterview journey={j} run={run} />}
          {leaving && j.status !== 'cancelled' && <SettlementCard settlement={j.settlement} />}
        </div>
      </div>
    </>
  );
}

function Probation() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(journeysAPI.probation);
  const [moving, setMoving] = useState(null);
  const [people, setPeople] = useState([]);
  useEffect(() => {
    employeesAPI.list({ status: 'active' }).then((res) => setPeople(res.data.data)).catch(() => {});
  }, []);
  if (failed) return <LoadError what="probation" onRetry={load} />;
  const today = localToday();
  const on = new Set((data || []).map((e) => e._id));
  const confirmIt = async (e) => {
    if (await confirm({ title: `Confirm ${e.employeeName}?`, body: 'Probation ends and they become a confirmed employee. Give it to them in writing too.', action: 'Confirm', danger: false })) run(() => journeysAPI.setProbation(e._id, { confirm: true }), `${e.employeeName} is confirmed`);
  };
  return (
    <Card title="On probation" description="Decide before the end date, together with their manager" action={<button type="button" onClick={() => setMoving({})} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add someone</button>} flush>
      {moving && (
        <RecordForm
          title={moving._id ? `Extend probation of ${moving.employeeName}` : 'Put someone on probation'}
          submitLabel="Save"
          initial={{ employee: moving._id || '', endsOn: toDateInput(moving.probationEndsOn) }}
          onClose={() => setMoving(null)}
          onSave={async (form) => { await journeysAPI.setProbation(form.employee, { endsOn: form.endsOn }); toast.success('Saved'); load(); }}
          sections={[{ fields: [
            !moving._id && { name: 'employee', label: 'Who', required: true, wide: true, options: [['', 'Choose someone'], ...people.filter((p) => !on.has(p._id)).map((p) => [p._id, p.employeeName])] },
            { name: 'endsOn', label: 'Probation ends on', type: 'date', required: true, wide: true },
          ].filter(Boolean) }]}
        />
      )}
      {!data ? <Loading /> : (
        <DataTable
          label="On probation"
          rows={data}
          columns={[
            { label: 'Person', cell: (e) => <Person name={e.employeeName} detail={e.designation || e.department} /> },
            { label: 'Manager', cell: (e) => e.manager?.name || '—' },
            { label: 'Joined', cell: (e) => shortDate(e.dateOfJoining) },
            { label: 'Ends', cell: (e) => { const ends = toDateInput(e.probationEndsOn); return <Badge tone={ends < today ? 'bad' : 'plain'} dot={ends < today}>{ends < today ? 'Ended ' : ''}{shortDate(ends)}</Badge>; } },
          ]}
          actions={(e) => <><button type="button" disabled={busy} onClick={() => setMoving(e)} className="btn-quiet btn-sm">Extend</button><button type="button" disabled={busy} onClick={() => confirmIt(e)} className="btn-secondary btn-sm">Confirm</button></>}
          empty={<Empty title="Nobody is on probation">People you hire through Recruitment are added with the length from their offer.</Empty>}
        />
      )}
    </Card>
  );
}

function StandardSteps({ kind }) {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(() => journeysAPI.standardSteps(kind));
  const [editing, setEditing] = useState(null);
  if (failed) return <LoadError what="the standard steps" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  const day = TEXT[kind].date.toLowerCase();
  const when = (n) => (n === 0 ? `On the ${day}` : `${plural(Math.abs(n), 'day')} ${n < 0 ? 'before' : 'after'}`);
  const save = (steps, message) => run(() => journeysAPI.saveStandardSteps(kind, steps), message);
  const reset = async () => {
    if (await confirm({ title: 'Go back to the original steps?', body: 'Your changes to this list are lost. Lists that have already started stay as they are.', action: 'Go back' })) save(null, 'Original steps are back');
  };
  return (
    <Card title="Standard steps" description="Everyone starts with these. Lists that have already started do not change" action={<><button type="button" disabled={busy} onClick={reset} className="btn-quiet btn-sm">Original steps</button><button type="button" onClick={() => setEditing({})} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add step</button></>} flush>
      {editing && (
        <RecordForm
          title={editing.title ? 'Edit step' : 'Add step'}
          submitLabel="Save"
          initial={{ title: editing.title || '', assignee: editing.assignee || 'hr', days: Math.abs(editing.day || 0), side: (editing.day || 0) < 0 ? 'before' : 'after' }}
          onClose={() => setEditing(null)}
          onSave={async (form) => {
            const step = { title: form.title, assignee: form.assignee, day: Number(form.days || 0) * (form.side === 'before' ? -1 : 1) };
            const next = editing.title ? data.map((s, i) => (i === editing.index ? step : s)) : [...data, step];
            return save(next, 'Standard steps updated');
          }}
          sections={[{ fields: [
            { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
            { name: 'assignee', label: 'Who does it', options: ASSIGNEES, wide: true },
            { name: 'days', label: 'Days', type: 'number', step: 1, max: 365, required: true },
            { name: 'side', label: 'Before or after', options: [['before', `Before the ${day}`], ['after', `On or after the ${day}`]] },
          ] }]}
        />
      )}
      <ul className="divide-y divide-line border-t border-line">
        {data.map((s, index) => (
          <li key={`${index} ${s.title}`} className="flex items-center justify-between gap-4 px-5 py-2.5">
            <div className="min-w-0"><p className="break-words">{s.title}</p><p className="text-[13px] text-ink-3">{nameIn(ASSIGNEES, s.assignee)}, {when(s.day).toLowerCase()}</p></div>
            <span className="flex shrink-0"><IconButton icon={Pencil} label={`Edit step: ${s.title}`} disabled={busy} onClick={() => setEditing({ ...s, index })} /><IconButton icon={Trash2} label={`Remove step: ${s.title}`} disabled={busy || data.length === 1} onClick={() => save(data.filter((_, i) => i !== index), 'Step removed')} /></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function JourneysPanel({ kind }) {
  const router = useRouter();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(() => journeysAPI.list(kind));
  const [starting, setStarting] = useState(false);
  const [signInDetails, showLogin] = useSignInDetails();
  const base = `/hr?tab=${kind}`;
  if (failed) return <LoadError what={kind} onRetry={load} />;
  if (!data) return <PageLoading />;
  const journey = data.find((j) => j._id === params.get('open'));
  if (journey) return <JourneyView key={journey._id} journey={journey} kind={kind} busy={busy} run={run} />;

  const active = data.filter((j) => j.status === 'active');
  const closed = data.filter((j) => j.status !== 'active');
  const views = [['active', 'In progress', active.length], ['closed', 'Finished', closed.length], ...(kind === 'onboarding' ? [['probation', 'Probation'], ['welcome', 'Email and Slack']] : []), ['steps', 'Standard steps']];
  const view = views.some(([id]) => id === params.get('view')) ? params.get('view') : 'active';
  const start = async ({ employee, date, reason, noticeDate, details }) => {
    const res = await journeysAPI.create({ kind, employee, date, ...(kind === 'offboarding' && { reason, noticeDate, details }) });
    toast.success(kind === 'onboarding' ? 'Onboarding started' : 'Offboarding started');
    await load();
    const { login, _id, employee: person } = res.data.data;
    showLogin(person?.employeeName || 'New colleague', login?.state === 'exists' ? null : login, () => router.push(`${base}&open=${_id}`));
  };
  const add = <button type="button" onClick={() => setStarting(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> {TEXT[kind].start}</button>;
  return (
    <>
      {signInDetails}
      {starting && <StartForm kind={kind} journeys={data} onClose={() => setStarting(false)} onSave={start} />}
      <PageHeader title={TEXT[kind].title} description={TEXT[kind].about} actions={add} />
      <Tabs className="mb-6" label={TEXT[kind].title} value={view} onChange={(id) => router.push(`${base}&view=${id}`, { scroll: false })} items={views} />
      {view === 'probation' ? <Probation /> : view === 'welcome' ? <WelcomePanel /> : view === 'steps' ? <StandardSteps kind={kind} /> : (
        <Card flush>
          <DataTable
            label={TEXT[kind].title}
            rows={view === 'active' ? active : closed}
            columns={[
              { label: 'Person', cell: (j) => <button type="button" onClick={() => router.push(`${base}&open=${j._id}`)} className="stretch text-left"><Person name={j.employee.employeeName} detail={j.employee.designation || j.employee.department} /></button> },
              { label: TEXT[kind].date, cell: (j) => formatDay(j.date) },
              { label: 'Manager', cell: (j) => j.employee.manager?.name || '—' },
              { label: 'Progress', cell: (j) => <Blocks value={progress(j)} /> },
              { label: 'Status', cell: (j) => (j.status === 'completed' ? <Badge tone="good" dot>Completed</Badge> : j.status === 'cancelled' ? <Badge>Stopped</Badge> : lateSteps(j) ? <Badge tone="bad" dot>{plural(lateSteps(j), 'step')} overdue</Badge> : <Badge tone="info" dot>On time</Badge>) },
            ]}
            empty={<Empty title={view === 'active' ? TEXT[kind].empty : 'Nothing here yet'}>{view === 'active' ? TEXT[kind].help : null}</Empty>}
          />
        </Card>
      )}
    </>
  );
}
