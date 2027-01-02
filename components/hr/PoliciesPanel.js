'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { employeesAPI, policiesAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { POLICY_CATEGORIES, nameIn } from '../../lib/hr';
import { formatDay, plural, shortDate } from '../../lib/people';
import { hasFullAccess } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Blocks, Card, DataTable, Empty, LoadError, Loading, PageHeader, PageLoading, Person, Tabs } from '../ui';
import { RulesForm, RulesInPolicy, RulesNotice } from './PolicyRules';
import PolicyText from './PolicyText';

const BASE = '/hr?tab=policies';
const blank = { title: '', category: 'other', summary: '', body: '', departments: [], mustConfirm: true, confirmWithinDays: 7, reviewEveryMonths: 12, changeNote: '' };
const contentOf = (p) => p.draft || p.current;
// What goes in the form: the text with its {{rules}}, not with the figures of the day it was published.
const writtenOf = (p) => p.draft || { ...p.current, changeNote: '', ...p.current?.source };

function PolicyStatus({ policy: p }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {p.archived ? <Badge>Archived</Badge> : p.current && <Badge tone="good" dot>Published, version {p.current.version}</Badge>}
      {p.draftStatus === 'waiting' && <Badge tone="warn" dot>With Operations</Badge>}
      {p.draftStatus === 'draft' && <Badge tone="info" dot>{p.current ? 'Changes in draft' : 'Draft'}</Badge>}
      {p.reviewDue && <Badge tone="warn" dot>Review due</Badge>}
      {p.changed?.length > 0 && !p.draft && <Badge tone="warn" dot>Figures changed</Badge>}
    </span>
  );
}

function PolicyForm({ policy, departments, onClose, onSave }) {
  const known = [...new Set([...departments, ...(contentOf(policy)?.departments || [])])];
  return (
    <RecordForm
      title={policy._id ? `Edit ${contentOf(policy).title}` : 'New policy'}
      description={policy.current ? 'Employees keep reading the current version until this one is approved' : 'Nobody sees it until it is approved'}
      submitLabel="Save draft"
      initial={{ ...blank, ...writtenOf(policy) }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        {
          fields: [
            { name: 'title', label: 'Title', required: true, wide: true, maxLength: 120 },
            { name: 'category', label: 'Category', options: POLICY_CATEGORIES },
            { name: 'reviewEveryMonths', label: 'Review again after, in months', type: 'number', min: 1, max: 60, step: 1, required: true },
            { name: 'summary', label: 'In one sentence', wide: true, maxLength: 300, optional: true },
            { name: 'body', label: 'Policy', type: 'textarea', rows: 18, wide: true, required: true, maxLength: 30000, hint: 'Start a line with # for a heading or - for a list item. Figures in {{double brackets}} are company rules, which the ERP fills in' },
            policy.current && { name: 'changeNote', label: 'What changed', wide: true, maxLength: 300, required: true, hint: 'Employees see this next to the new version' },
          ],
        },
        {
          title: 'Who it is for',
          fields: [
            {
              name: 'departments',
              wide: true,
              render: (f, set) => (
                <fieldset>
                  <legend className="mb-1.5 text-[13px] text-ink-2">Departments</legend>
                  {known.length ? (
                    <div className="flex flex-wrap gap-2">
                      {known.map((d) => (
                        <label key={d} className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-2 px-3">
                          <input type="checkbox" checked={f.departments.includes(d)} onChange={() => set({ departments: f.departments.includes(d) ? f.departments.filter((x) => x !== d) : [...f.departments, d] })} /> {d}
                        </label>
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-1.5 text-[13px] text-ink-3">{f.departments.length ? 'Only the departments you chose' : 'Nothing chosen: it is for everyone'}</p>
                </fieldset>
              ),
            },
            { name: 'mustConfirm', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.mustConfirm} onChange={(e) => set({ mustConfirm: e.target.checked })} /> Everyone has to confirm that they have read it</label> },
            form.mustConfirm && { name: 'confirmWithinDays', label: 'Days to confirm', type: 'number', min: 1, max: 90, step: 1, required: true },
          ],
        },
      ]}
    />
  );
}

function Confirmations({ policy }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    policiesAPI.confirmations(policy._id).then((res) => setRows(res.data.data)).catch(() => setFailed(true));
  }, [policy._id, policy.current.version, attempt]);
  if (failed) return <LoadError what="the confirmations" onRetry={() => setAttempt((n) => n + 1)} />;
  const today = new Date().toLocaleDateString('en-CA');
  const sorted = [...(rows || [])].sort((a, b) => !!a.confirmedAt - !!b.confirmedAt);
  return (
    <Card title="Who has confirmed" description={rows ? `${rows.filter((r) => r.confirmedAt).length} of ${plural(rows.length, 'person', 'people')}, version ${policy.current.version}` : undefined} flush>
      {!rows ? <Loading /> : (
        <DataTable
          label="Confirmations"
          rows={sorted}
          columns={[
            { label: 'Person', cell: (r) => <Person name={r.employeeName} detail={r.department || r.designation} /> },
            {
              label: 'Confirmed',
              cell: (r) => (r.confirmedAt ? <Badge tone="good" dot>{shortDate(r.confirmedAt)}</Badge> : !r.hasLogin ? <Badge>No portal login</Badge> : <Badge tone={r.confirmBy < today ? 'bad' : 'warn'} dot>{r.confirmBy < today ? 'Overdue since' : 'Due'} {shortDate(r.confirmBy)}</Badge>),
            },
          ]}
          empty={<Empty title="Nobody to confirm">No active employee is in the departments you chose.</Empty>}
        />
      )}
    </Card>
  );
}

function PolicyDetail({ policy: p, user, busy, run, onEdit, onRules }) {
  const confirm = useConfirm();
  const router = useRouter();
  const [version, setVersion] = useState('now');
  const final = hasFullAccess(user);
  const waiting = p.draftStatus === 'waiting';
  const drafted = !!p.draft;
  const showing = version === 'draft' || !p.current ? 'draft' : 'now';
  const view = showing === 'draft' ? { ...p.draft, ...p.shown } : p.current;

  const publish = async () => {
    const ok = await confirm({ title: `Publish ${p.draft.title}?`, body: `${p.draft.departments.length ? `Everyone in ${p.draft.departments.join(' and ')}` : 'Every employee'} sees it in their portal${p.draft.mustConfirm ? ` and has ${plural(p.draft.confirmWithinDays, 'day')} to confirm it` : ''}.`, action: 'Publish', danger: false });
    if (ok) run(() => (waiting ? policiesAPI.answer(p._id, { approve: true }) : policiesAPI.send(p._id)), 'Policy published');
  };
  const sendBack = async () => {
    const comment = await confirm({ title: 'Ask for changes?', body: 'HR gets the policy back as a draft.', action: 'Send back', danger: false, input: { label: 'What should change', required: true } });
    if (comment) run(() => policiesAPI.answer(p._id, { approve: false, comment }), 'Sent back to HR');
  };
  const drop = async () => {
    if (!(await confirm({ title: p.current ? 'Drop these changes?' : 'Delete this draft?', body: p.current ? 'The published version stays as it is.' : 'It was never published. This cannot be undone.' }))) return;
    if (await run(() => policiesAPI.deleteDraft(p._id), 'Draft deleted') && !p.current) router.push(BASE);
  };
  const archive = async () => {
    if (p.archived) return run(() => policiesAPI.archive(p._id, false), 'Policy is back');
    if (await confirm({ title: `Archive ${p.current.title}?`, body: 'Employees no longer see it. The confirmations are kept.', action: 'Archive' })) run(() => policiesAPI.archive(p._id, true), 'Policy archived');
    return null;
  };

  return (
    <>
      <PageHeader
        title={contentOf(p).title}
        back={{ href: BASE, label: 'All policies' }}
        description={contentOf(p).summary || undefined}
        actions={
          <>
            {p.current && <button type="button" disabled={busy} onClick={archive} className="btn-quiet">{p.archived ? 'Bring back' : 'Archive'}</button>}
            {drafted && <button type="button" disabled={busy} onClick={drop} className="btn-quiet">{p.current ? 'Drop changes' : 'Delete draft'}</button>}
            {!p.archived && <button type="button" disabled={busy} onClick={onEdit} className="btn-secondary">Edit</button>}
            {waiting && final && <button type="button" disabled={busy} onClick={sendBack} className="btn-secondary">Ask for changes</button>}
            {drafted && final && <button type="button" disabled={busy} onClick={publish} className="btn-primary">{waiting ? 'Approve and publish' : 'Publish'}</button>}
            {p.draftStatus === 'draft' && drafted && !final && <button type="button" disabled={busy} onClick={() => run(() => policiesAPI.send(p._id), 'Sent to the Operations Manager')} className="btn-primary">Send for approval</button>}
          </>
        }
      />
      <div className="space-y-6">
        {p.sentBack && p.draftStatus === 'draft' && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Changes requested: {p.sentBack}</p>}
        {p.changed?.length > 0 && !drafted && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-tint px-4 py-3 text-warn">
            <div className="min-w-0 flex-1 basis-72">
              <p className="font-medium">The ERP now says something else than this policy</p>
              <ul className="mt-1 space-y-0.5">{p.changed.map((c) => <li key={c.key} className="break-words">{c.label}: {c.now.replace(/\n- /g, '; ')} (the policy says {c.was.replace(/\n- /g, '; ')})</li>)}</ul>
            </div>
            <button type="button" disabled={busy} onClick={() => run(() => policiesAPI.refresh(p._id), 'Draft made with the new figures')} className="btn-secondary btn-sm">Update the policy</button>
          </div>
        )}
        {p.reviewDue && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-tint px-4 py-3 text-warn">
            <p>It is time to check that this policy is still right.</p>
            <button type="button" disabled={busy} onClick={() => run(() => policiesAPI.reviewed(p._id), 'Marked as reviewed')} className="btn-secondary btn-sm">Still right</button>
          </div>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card flush>
            {p.current && drafted && <Tabs className="px-5 pt-3 md:px-5" label="Versions" value={showing} onChange={setVersion} items={[['now', 'Published now'], ['draft', waiting ? 'Waiting for approval' : 'Draft']]} />}
            <div className="p-5 md:p-6">{view.changeNote && <p className="mb-5 rounded-lg bg-canvas px-4 py-3 text-ink-2">What changed: {view.changeNote}</p>}<PolicyText text={view.body} /></div>
          </Card>
          <div className="space-y-6">
          <Card title="Details">
            <dl className="space-y-4">
              {[
                ['Status', <PolicyStatus key="s" policy={p} />],
                ['Category', nameIn(POLICY_CATEGORIES, view.category)],
                ['For', view.departments.length ? view.departments.join(', ') : 'Everyone'],
                ['Has to be confirmed', view.mustConfirm ? `Yes, within ${plural(view.confirmWithinDays, 'day')}` : 'No'],
                p.current && ['Published', `${shortDate(p.current.publishedAt)}${p.current.publishedBy?.name ? ` by ${p.current.publishedBy.name}` : ''}`],
                p.nextReview && ['Next review', formatDay(p.nextReview)],
                p.history?.length > 0 && ['Earlier versions', p.history.map((h) => `Version ${h.version}, ${shortDate(h.publishedAt)}`).join('; ')],
              ].filter(Boolean).map(([label, value]) => <div key={label}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}
            </dl>
          </Card>
          {showing === 'draft' && <RulesInPolicy facts={p.shown?.facts} onEdit={onRules} />}
          </div>
        </div>
        {p.current?.mustConfirm && !p.archived && <Confirmations policy={p} />}
      </div>
    </>
  );
}

export default function PoliciesPanel() {
  const { user } = useAuth();
  const router = useRouter();
  const open = useSearchParams().get('open');
  const { data, failed, busy, load, run } = useRecords(policiesAPI.list);
  const [editing, setEditing] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const rules = useRecords(policiesAPI.rules);
  const [settingRules, setSettingRules] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [view, setView] = useState('active');
  useEffect(() => {
    policiesAPI.templates().then((res) => setTemplates(res.data.data)).catch(() => {});
    employeesAPI.list({ status: 'active' }).then((res) => setDepartments([...new Set(res.data.data.map((e) => e.department).filter(Boolean))].sort())).catch(() => {});
  }, []);

  if (failed) return <LoadError what="policies" onRetry={load} />;
  if (!data) return <PageLoading />;
  const policy = open && data.find((p) => p._id === open);

  const save = async (form) => {
    const payload = { ...Object.fromEntries(Object.keys(blank).map((k) => [k, form[k]])), confirmWithinDays: Number(form.confirmWithinDays || 7), reviewEveryMonths: Number(form.reviewEveryMonths || 12) };
    const res = await (editing._id ? policiesAPI.update(editing._id, payload) : policiesAPI.create(payload));
    toast.success('Draft saved');
    await load();
    if (!editing._id) router.push(`${BASE}&open=${res.data.data._id}`);
  };
  const saveRules = async (answers) => {
    await policiesAPI.saveRules(answers);
    toast.success('Company rules saved');
    await Promise.all([rules.load(), load()]);
  };
  const form = (
    <>
      {editing && <PolicyForm policy={editing} departments={departments} onClose={() => setEditing(null)} onSave={save} />}
      {settingRules && rules.data && <RulesForm rules={rules.data} onClose={() => setSettingRules(false)} onSave={saveRules} />}
    </>
  );
  if (policy) return <>{form}<PolicyDetail key={policy._id} policy={policy} user={user} busy={busy} run={run} onEdit={() => setEditing(policy)} onRules={() => setSettingRules(true)} /></>;

  const used = new Set(data.map((p) => contentOf(p)?.title));
  const suggestions = templates.filter((t) => !used.has(t.title));
  const start = (template) => {
    setChoosing(false);
    setEditing({ draft: { ...blank, ...template } });
  };
  const rows = data.filter((p) => (view === 'archived') === p.archived);
  const add = (
    <>
      {rules.data?.every((r) => ['erp', 'answer'].includes(r.from)) && <button type="button" onClick={() => setSettingRules(true)} className="btn-secondary">Company rules</button>}
      <button type="button" onClick={() => (suggestions.length ? setChoosing((v) => !v) : start({}))} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New policy</button>
    </>
  );
  return (
    <>
      {form}
      <PageHeader title="Policies" description="Write them, get them approved, and see who has read them" actions={add} />
      <div className="space-y-6">
        {rules.data && !!data.length && <RulesNotice rules={rules.data} onOpen={() => setSettingRules(true)} />}
        {(choosing || !data.length) && (
          <Card title="Start from a template" description="Written for your company. The ERP fills in your own rules" action={<button type="button" onClick={() => start({})} className="btn-secondary btn-sm">Start empty</button>}>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {suggestions.map((t) => (
                <li key={t.key}>
                  <button type="button" onClick={() => start(t)} className="h-full w-full rounded-lg border border-line p-4 text-left transition-colors hover:border-ink-3">
                    <span className="block font-medium">{t.title}</span>
                    <span className="mt-0.5 block text-[13px] text-ink-3">{t.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-ink-3">Leave, notice and settlement rules depend on your province, so have a labour lawyer check those before you publish.</p>
          </Card>
        )}
        {!!data.length && (
          <>
            <Tabs label="Policies" value={view} onChange={setView} items={[['active', 'In use', data.filter((p) => !p.archived).length], ['archived', 'Archived', data.filter((p) => p.archived).length]]} />
            <Card flush>
              <DataTable
                label="Policies"
                rows={rows}
                columns={[
                  { label: 'Policy', cell: (p) => <button type="button" onClick={() => router.push(`${BASE}&open=${p._id}`)} className="stretch text-left font-medium hover:underline">{contentOf(p).title}</button> },
                  { label: 'Category', cell: (p) => nameIn(POLICY_CATEGORIES, contentOf(p).category) },
                  { label: 'For', cell: (p) => (contentOf(p).departments.length ? contentOf(p).departments.join(', ') : 'Everyone') },
                  { label: 'Status', cell: (p) => <PolicyStatus policy={p} /> },
                  { label: 'Confirmed', cell: (p) => (p.current?.mustConfirm && p.audience ? <Blocks value={Math.round((p.confirmed / p.audience) * 100)} label="Confirmed" /> : '—') },
                ]}
                empty={<Empty title="Nothing here" />}
              />
            </Card>
          </>
        )}
      </div>
    </>
  );
}
