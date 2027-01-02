'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExternalLink, Plus } from 'lucide-react';
import { bugsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { dayText, isLate } from '../../lib/delivery';
import { BUG_LABELS, BUG_TONES, FOUND_BY, SEVERITIES, SEVERITY_CHOICES, SEVERITY_TONES, devLink } from '../../lib/development';
import { PRIORITIES, labelOf } from '../../lib/projects';
import { plural, shortDate } from '../../lib/people';
import BugCheck from '../ai/BugCheck';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../ui';

const FIELDS = { title: '', severity: '', foundBy: 'team', steps: '', expected: '', actual: '', where: '', link: '', due: '', priority: '' };

// `bug` can also be the start of a new one, such as from a test that failed.
export function BugForm({ bug, data, onClose, onSave }) {
  const { manages, projects, people } = data;
  const team = (project) => people.filter((p) => p.projects.includes(project));
  return (
    <RecordForm
      title={bug._id ? 'Edit bug' : 'Report a bug'}
      description={bug._id ? undefined : 'Somebody who has never seen it should be able to repeat it'}
      submitLabel={bug._id ? 'Save changes' : 'Report'}
      initial={{ ...Object.fromEntries(Object.entries(FIELDS).map(([k, empty]) => [k, bug[k] ?? empty])), project: bug.project?._id || (projects.length === 1 ? projects[0]._id : ''), assignee: bug.assignee?._id || '', take: false }}
      onClose={onClose}
      onSave={({ priority, ...form }) => onSave({ ...form, ...(priority && { priority }) })}
      sections={(form) => {
        // Whoever fixes bugs according to their designation comes first.
        const known = team(form.project).sort((a, b) => b.fixes - a.fixes);
        const others = people.filter((p) => !known.includes(p));
        return [
          {
            fields: [
              { name: 'title', label: 'What goes wrong', required: true, wide: true, maxLength: 160, placeholder: 'The cart total is wrong with a discount code' },
              { name: 'project', label: 'Project', required: true, disabled: !!bug.project, options: [['', 'Choose a project'], ...projects.map((p) => [p._id, p.name])] },
              { name: 'foundBy', label: 'Who found it', options: FOUND_BY },
              { name: 'severity', label: 'How bad is it', required: true, wide: true, options: [['', 'Choose'], ...SEVERITY_CHOICES] },
              { name: 'steps', label: 'How to repeat it', type: 'textarea', wide: true, optional: true, maxLength: 3000, placeholder: '1. Add two products\n2. Use the code SUMMER\n3. Open the cart' },
              { name: 'expected', label: 'What should happen', type: 'textarea', optional: true, maxLength: 1000 },
              { name: 'actual', label: 'What happens instead', type: 'textarea', optional: true, maxLength: 1000 },
              { name: 'where', label: 'Where', wide: true, optional: true, maxLength: 300, placeholder: 'Test site, Safari on an iPhone' },
              !bug._id && { name: 'link', label: 'Link to a screenshot or the page', wide: true, optional: true, maxLength: 500, placeholder: 'https://' },
              !bug._id && { name: 'known', wide: true, render: (f) => <BugCheck form={f} /> },
            ],
          },
          manages ? {
            title: 'Plan',
            fields: [
              { name: 'assignee', label: 'Who fixes it', options: [['', 'Nobody yet'], ...known.map((p) => [p._id, `${p.employeeName}${p.designation ? `, ${p.designation}` : ''}`]), ...others.map((p) => [p._id, `${p.employeeName} (not on this project)`])] },
              { name: 'due', label: 'By when', type: 'date', optional: true },
              { name: 'priority', label: 'Priority', wide: true, options: [...(bug._id ? [] : [['', 'By how bad it is']]), ...PRIORITIES], hint: 'How bad a bug is, and how soon it is fixed, are not always the same' },
            ],
          } : !bug._id && data.canFix && { fields: [{ name: 'take', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" className="h-4 w-4" checked={f.take} onChange={(e) => set({ take: e.target.checked })} /> I will fix it myself</label> }] },
        ].filter(Boolean);
      }}
    />
  );
}

const Fact = ({ label, children }) => (children ? <div><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{children}</dd></div> : null);

function BugView({ bug: b, data, busy, run, onEdit }) {
  const confirm = useConfirm();
  const late = isLate(b, data.today);
  const retest = async (ok) => {
    const note = await confirm(ok
      ? { title: 'Is it really fixed?', body: `You repeated the steps, and it works now.${data.manages ? ' The bug is closed.' : ' The project manager closes the bug.'}`, action: 'It is fixed', danger: false, input: { label: 'What did you test? (optional)' } }
      : { title: 'What still goes wrong?', body: 'It goes back to whoever fixes it.', action: 'Send back', danger: false, input: { label: 'What you saw', required: true } });
    if (note !== null && (ok || note)) run(() => bugsAPI.retest(b._id, { ok, note }), ok ? 'Saved' : 'Sent back');
  };
  const explain = async () => {
    const cause = await confirm({ title: 'Why did it happen?', body: 'A line is enough. It helps to stop the next one.', action: 'Save', danger: false, input: { label: 'Cause', required: true } });
    if (cause) run(() => bugsAPI.saveCause(b._id, cause), 'Saved');
  };
  return (
    <>
      <PageHeader
        back={{ href: devLink('bugs'), label: 'Bugs' }}
        title={b.title}
        description={`${b.project.name}, reported ${shortDate(b.createdAt)}${b.reportedBy ? ` by ${b.reportedBy.name}` : ''}`}
        actions={
          <>
            {b.canTake && <button type="button" disabled={busy} onClick={() => run(() => bugsAPI.take(b._id), 'It is yours. Find it under My work.')} className="btn-primary">I will fix it</button>}
            {b.canRetest && (b.passed && data.manages ? <button type="button" disabled={busy} onClick={() => retest(true)} className="btn-primary">Close the bug</button> : !b.passed && <button type="button" disabled={busy} onClick={() => retest(true)} className="btn-primary">It is fixed</button>)}
            {b.canRetest && <button type="button" disabled={busy} onClick={() => retest(false)} className="btn-secondary">Still broken</button>}
            {b.canEdit && <button type="button" onClick={onEdit} className="btn-secondary">{data.manages && !b.assignee ? 'Plan it' : 'Edit'}</button>}
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="What happens">
            <dl className="space-y-4">
              <Fact label="How to repeat it">{b.steps}</Fact>
              <Fact label="What should happen">{b.expected}</Fact>
              <Fact label="What happens instead">{b.actual || b.details}</Fact>
              <Fact label="Where">{b.where}</Fact>
              {!(b.steps || b.expected || b.actual || b.details || b.where) && <p className="text-ink-3">Nothing is written down yet.</p>}
            </dl>
            {b.link && <a href={b.link} target="_blank" rel="noreferrer" className="link mt-4 inline-flex items-center gap-1">Open the link <ExternalLink size={14} strokeWidth={1.5} /></a>}
          </Card>
          <Card title="Tested again" flush>
            {b.retests.length ? <ul className="divide-y divide-line border-t border-line">{b.retests.map((r) => <li key={r.at} className="flex items-start justify-between gap-4 px-5 py-3"><div className="min-w-0"><p className="break-words">{r.note || 'Works now'}</p><p className="text-[13px] text-ink-3">{r.by?.name || 'Former colleague'}, {shortDate(r.at)}</p></div><Badge tone={r.ok ? 'good' : 'bad'} dot>{r.ok ? 'Fixed' : 'Still broken'}</Badge></li>)}</ul> : <p className="px-5 pb-5 text-ink-3">{b.status === 'review' ? 'The fix is handed in. Somebody other than whoever fixed it repeats the steps.' : 'Once the fix is handed in, somebody else repeats the steps.'}</p>}
          </Card>
        </div>
        <Card title="Where it stands">
          <dl className="space-y-4">
            <div className="flex flex-wrap gap-1.5"><Badge tone={BUG_TONES[b.status]} dot>{BUG_LABELS[b.status]}</Badge>{b.severity && <Badge tone={SEVERITY_TONES[b.severity]}>{labelOf(SEVERITIES, b.severity)}</Badge>}{b.passed && <Badge tone="good">Second test passed</Badge>}</div>
            <Fact label="Who fixes it">{b.assignee?.employeeName || 'Nobody yet'}</Fact>
            <Fact label="By when">{b.due && <span className={late ? 'text-bad' : ''}>{dayText(b.due)}{late && ', overdue'}</span>}</Fact>
            <Fact label="Priority">{labelOf(PRIORITIES, b.priority)}</Fact>
            <Fact label="Found by">{b.foundBy && labelOf(FOUND_BY, b.foundBy)}</Fact>
            <Fact label="Waiting for">{b.blocked}</Fact>
            <Fact label="Came back">{b.returned > 0 && plural(b.returned, 'time')}</Fact>
            <Fact label="Why it happened">{b.cause}</Fact>
          </dl>
          {(b.canExplain || data.manages) && b.status !== 'todo' && <button type="button" onClick={explain} className="btn-secondary btn-sm mt-4">{b.cause ? 'Change the cause' : 'Write why it happened'}</button>}
        </Card>
      </div>
    </>
  );
}

const SHOW = [['open', 'Open'], ['retest', 'Test again'], ['mine', 'Mine'], ['closed', 'Closed']];
const FILTERS = { open: (b) => b.status !== 'done', retest: (b) => b.status === 'review', mine: (b) => b.mine && b.status !== 'done', closed: (b) => b.status === 'done' };
const RANK = { critical: 0, major: 1, minor: 2, trivial: 3 };

export default function BugsPanel() {
  const router = useRouter();
  const id = useSearchParams().get('open');
  const { data, failed, busy, load, run } = useRecords(bugsAPI.list);
  const [show, setShow] = useState('open');
  const [project, setProject] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  useAddParam(() => setEditing({}), !!data);
  if (failed) return <LoadError what="the bugs" onRetry={load} />;
  if (!data) return <PageLoading />;
  const save = (form) => run(() => (editing._id ? bugsAPI.update(editing._id, form) : bugsAPI.create(form)), editing._id ? 'Saved' : 'Bug reported');
  const form = editing && <BugForm bug={editing} data={data} onClose={() => setEditing(null)} onSave={save} />;
  const bug = id && data.bugs.find((b) => b._id === id);
  if (bug) return <>{form}<BugView bug={bug} data={data} busy={busy} run={run} onEdit={() => setEditing(bug)} /></>;

  const rows = data.bugs
    .filter((b) => FILTERS[show](b) && (!project || b.project._id === project) && b.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (RANK[a.severity] ?? 2) - (RANK[b.severity] ?? 2));
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Report a bug</button>;
  return (
    <>
      {form}
      <PageHeader title="Bugs" description="Something agreed that does not work. Something new is a scope change" actions={add} />
      <Card flush>
        <div className="filters border-b border-line p-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search bugs" />
          {data.projects.length > 1 && <select aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)} className="input w-auto max-w-full"><option value="">All projects</option>{data.projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>}
          <div className="max-w-full overflow-x-auto"><Segmented label="Which bugs" items={data.manages ? SHOW.filter(([k]) => k !== 'mine') : data.canFix ? SHOW : SHOW.filter(([k]) => k !== 'mine' || data.bugs.some((b) => b.mine))} value={show} onChange={setShow} /></div>
        </div>
        <DataTable
          label="Bugs"
          rows={rows}
          empty={<Empty title={id ? 'This bug is not here any more' : data.bugs.length ? 'No bugs here' : 'No bugs reported'}>{!data.bugs.length && 'Report one as soon as you see it, with the steps to repeat it.'}</Empty>}
          columns={[
            { label: 'Bug', cell: (b) => <span className="block min-w-0"><button type="button" onClick={() => router.push(devLink('bugs', b._id))} className="stretch break-words text-left font-medium">{b.title}</button><span className="block text-[13px] text-ink-3">{b.project.name}</span></span> },
            { label: 'How bad', cell: (b) => (b.severity ? <Badge tone={SEVERITY_TONES[b.severity]}>{labelOf(SEVERITIES, b.severity)}</Badge> : <span className="text-ink-3">Not set</span>) },
            { label: 'Who fixes it', cell: (b) => b.assignee?.employeeName || <span className="text-warn">Nobody yet</span> },
            { label: 'By when', cell: (b) => <span className={`whitespace-nowrap ${isLate(b, data.today) ? 'text-bad' : ''}`}>{b.due ? dayText(b.due) : '—'}</span> },
            { label: 'Status', cell: (b) => <Badge tone={b.passed ? 'good' : BUG_TONES[b.status]} dot>{b.passed ? 'Fix confirmed' : BUG_LABELS[b.status]}</Badge> },
          ]}
        />
      </Card>
    </>
  );
}
