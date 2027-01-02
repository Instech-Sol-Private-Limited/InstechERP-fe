'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { proposalsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { CLOSED, EXTRAS, LEAD_STATUSES, LEAD_TONES, PLACES, STRATEGIES, namesFor } from '../../lib/bd';
import { usePageExport } from '../../hooks/usePageExport';
import { dayText } from '../../lib/delivery';
import { formatMonth, localToday } from '../../lib/people';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput, Segmented, Stat, Stats } from '../ui';

const BLANK = { by: '', sentOn: '', profile: '', title: '', link: '', country: '', clientHistory: '', strategy: 'quality', place: '', extras: [], connects: '', boost: '', refunded: '', interviewing: '', invites: '', activity: '', viewed: false, closedWhy: '' };
const personOf = (p) => p.by?.name || p.byName || 'Nobody';

function resultOf(p) {
  if (p.lead) return [labelOf(LEAD_STATUSES, p.lead.status), LEAD_TONES[p.lead.status]];
  if (p.closedWhy) return [labelOf(CLOSED, p.closedWhy), 'plain'];
  return p.viewedOn ? ['Viewed', 'warn'] : ['Sent', 'plain'];
}

function ProposalForm({ proposal, data, onClose, onSave }) {
  const edit = !!proposal._id;
  // The profile somebody used last is probably the one they use now.
  const usual = data.proposals.find((p) => p.mine)?.profile || (data.profiles.length === 1 ? data.profiles[0] : '');
  const initial = { ...BLANK, sentOn: data.today, profile: usual, ...Object.fromEntries(Object.keys(BLANK).filter((k) => edit && proposal[k] !== undefined).map((k) => [k, proposal[k] ?? ''])), by: proposal.by?._id || '', viewed: !!proposal.viewedOn };
  const box = (name, text) => ({ name, wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form[name]} onChange={(e) => set({ [name]: e.target.checked })} /> {text}</label> });
  return (
    <RecordForm
      title={edit ? 'Edit proposal' : 'Log a proposal'}
      submitLabel={edit ? 'Save changes' : 'Add to the log'}
      initial={initial}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'title', label: 'Job title', required: true, wide: true, maxLength: 300 },
          { name: 'link', label: 'Proposal link', type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://www.upwork.com/…' },
          data.profiles.length ? { name: 'profile', label: 'Upwork profile', required: true, options: namesFor(data.profiles, initial.profile) } : { name: 'profile', label: 'Upwork profile', required: true, maxLength: 60, hint: 'The BD Manager can set up a list in BD settings' },
          { name: 'sentOn', label: 'Sent on', type: 'date', required: true, max: data.today },
          { name: 'connects', label: 'Connects, boost included', type: 'number', step: 1, required: true },
          { name: 'boost', label: 'Of them for the boost', type: 'number', step: 1, optional: true },
          { name: 'strategy', label: 'Strategy', options: STRATEGIES },
          { name: 'place', label: 'Proposals it already had', options: PLACES },
          { name: 'extras', wide: true, render: (form, set) => (
            <fieldset>
              <legend className="mb-1.5 text-[13px] text-ink-2">Value added</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {EXTRAS.map(([id, text]) => <label key={id} className="flex items-center gap-2"><input type="checkbox" checked={form.extras.includes(id)} onChange={(e) => set({ extras: e.target.checked ? [...form.extras, id] : form.extras.filter((x) => x !== id) })} /> {text}</label>)}
              </div>
            </fieldset>
          ) },
        ] },
        { title: 'The client', fields: [
          { name: 'country', label: 'Country', optional: true, maxLength: 80 },
          { name: 'clientHistory', label: 'History', optional: true, maxLength: 500, placeholder: '$20K spent, 4.9 stars' },
        ] },
        edit && { title: 'What came of it', fields: [
          box('viewed', 'The client viewed it'),
          !proposal.lead && { name: 'closedWhy', label: 'Closed', options: CLOSED },
          { name: 'refunded', label: 'Connects that came back', type: 'number', step: 1, optional: true },
          { name: 'interviewing', label: 'Interviewing', type: 'number', step: 1, optional: true },
          { name: 'invites', label: 'Invites sent', type: 'number', step: 1, optional: true },
          { name: 'activity', label: 'Activity on the job', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        ] },
        data.manages && { title: 'Sent by', fields: [{ name: 'by', label: 'Person', wide: true, options: [['', edit && !proposal.by ? personOf(proposal) : 'Me'], ...data.people.map((p) => [p._id, p.name])] }] },
      ].filter(Boolean)}
    />
  );
}

function AnsweredForm({ proposal, data, onClose, onSave }) {
  return (
    <RecordForm
      title="The client answered"
      description={proposal.title}
      submitLabel="Add to the leads"
      initial={{ clientName: '', repliedOn: data.today, niche: '', clientBudget: '', offer: '', note: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'clientName', label: "Client's name", required: true, maxLength: 120 },
        { name: 'repliedOn', label: 'Answered on', type: 'date', required: true, min: proposal.sentOn, max: data.today },
        { name: 'niche', label: 'Niche', options: namesFor(data.niches, '', 'Not chosen') },
        { name: 'clientBudget', label: "Client's budget", optional: true, maxLength: 120 },
        { name: 'offer', label: 'What we offered', wide: true, optional: true, maxLength: 120 },
        { name: 'note', label: 'What they said', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
      ] }]}
    />
  );
}

const SHOW = [['all', 'All'], ['waiting', 'No answer yet'], ['answered', 'Answered'], ['closed', 'Closed']];
const FILTERS = { all: () => true, waiting: (p) => !p.lead && !p.closedWhy, answered: (p) => !!p.lead, closed: (p) => !!p.closedWhy };

export default function LogPanel() {
  const router = useRouter();
  const confirm = useConfirm();
  const [month, setMonth] = useState(localToday().slice(0, 7));
  return <Log key={month} month={month} setMonth={setMonth} router={router} confirm={confirm} />;
}

function Log({ month, setMonth, router, confirm }) {
  const { data, failed, busy, load, run } = useRecords(() => proposalsAPI.list(month));
  const exportPage = usePageExport();
  const [editing, setEditing] = useState(null);
  const [answered, setAnswered] = useState(null);
  const [show, setShow] = useState('all');
  const [person, setPerson] = useState('');
  const [query, setQuery] = useState('');
  useAddParam(() => setEditing({}));
  if (failed) return <LoadError what="the daily log" onRetry={load} />;
  if (!data) return <PageLoading />;

  const names = [...new Set(data.proposals.map(personOf))].sort();
  const mine = data.proposals.filter((p) => !person || personOf(p) === person);
  const rows = mine.filter((p) => FILTERS[show](p) && `${p.title} ${p.country} ${p.profile} ${p.lead?.clientName || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const share = (n) => (mine.length ? `${Math.round((n / mine.length) * 100)}% of the proposals` : undefined);
  const viewed = mine.filter((p) => p.viewedOn || p.lead).length;
  const replies = mine.filter((p) => p.lead).length;
  const save = ({ viewed: seen, ...form }) => run(() => (editing._id ? proposalsAPI.update(editing._id, { ...form, viewed: seen }) : proposalsAPI.create(form)), editing._id ? 'Saved' : 'Added to the log');
  const answer = async (form) => {
    let id;
    const done = await run(async () => { id = (await proposalsAPI.answered(answered._id, form)).data.data._id; }, 'Added to the leads');
    if (done) router.push(`/bd?tab=leads&open=${id}`);
    return done;
  };
  const remove = async (p) => {
    if (await confirm({ title: 'Delete this proposal?', body: p.title })) run(() => proposalsAPI.delete(p._id), 'Deleted');
  };
  const csv = () => exportPage(`the daily log of ${formatMonth(month)}`, `daily-log-${month}.csv`, [
    ['Date', 'By', 'Profile', 'Job title', 'Link', 'Country', 'Client history', 'Strategy', 'Proposals it had', 'Value added', 'Boost', 'Connects', 'Came back', 'Viewed', 'Result', 'Client', 'Activity'],
    ...rows.map((p) => [p.sentOn, personOf(p), p.profile, p.title, p.link, p.country, p.clientHistory, p.strategy, p.place, p.extras.join(', '), p.boost, p.connects, p.refunded, p.viewedOn || p.lead ? 'Yes' : 'No', resultOf(p)[0], p.lead?.clientName || '', p.activity]),
  ]);

  return (
    <>
      {editing && <ProposalForm proposal={editing} data={data} onClose={() => setEditing(null)} onSave={save} />}
      {answered && <AnsweredForm proposal={answered} data={data} onClose={() => setAnswered(null)} onSave={answer} />}
      <PageHeader
        title="Upwork log"
        description={data.manages ? 'Every proposal the team sent, and what came of it' : 'Every proposal you sent, and what came of it'}
        actions={<><MonthPicker value={month} max={localToday().slice(0, 7)} onChange={setMonth} /><button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Log a proposal</button></>}
      />
      <div className="space-y-6">
        <Stats>
          <Stat label="Sent" value={mine.length} note={month === data.today.slice(0, 7) ? `${mine.filter((p) => p.sentOn === data.today).length} today` : formatMonth(month)} />
          <Stat label="Viewed" value={viewed} note={share(viewed)} />
          <Stat label="Answered" value={replies} note={share(replies)} />
          <Stat label="Connects used" value={mine.reduce((s, p) => s + p.connects - p.refunded, 0)} note="Without the ones that came back" />
        </Stats>
        <Card flush>
          <div className="filters border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search jobs or clients" />
            {names.length > 1 && <select aria-label="Person" className="input w-auto" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>}
            <div className="max-w-full overflow-x-auto"><Segmented label="Which proposals" items={SHOW} value={show} onChange={setShow} /></div>
            {rows.length > 0 && <IconButton icon={Download} label="Download as a sheet" onClick={csv} className="sm:ml-auto max-sm:!w-10" />}
          </div>
          <DataTable
            label="Proposals"
            rows={rows}
            columns={[
              { label: 'Job', cell: (p) => <span className="block min-w-0 md:max-w-sm">{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{p.title}</a> : <span className="font-medium">{p.title}</span>}<span className="block text-[13px] text-ink-3">{[p.country, p.clientHistory].filter(Boolean).join(', ')}</span></span> },
              { label: 'Sent', cell: (p) => <span className="whitespace-nowrap">{dayText(p.sentOn)}{names.length > 1 && <span className="block text-[13px] text-ink-3">{personOf(p)}</span>}</span> },
              { label: 'Profile', cell: (p) => p.profile },
              { label: 'Value added', cell: (p) => (p.extras.length ? p.extras.map((e) => labelOf(EXTRAS, e)).join(', ') : '—') },
              { label: 'Connects', right: true, cell: (p) => <span>{p.connects - p.refunded}{(p.boost > 0 || p.refunded > 0) && <span className="block whitespace-nowrap text-[13px] text-ink-3">{p.refunded > 0 ? `${p.refunded} came back` : `${p.boost} boost`}</span>}</span> },
              { label: 'Result', cell: (p) => { const [text, tone] = resultOf(p); return <span><Badge tone={tone} dot>{text}</Badge>{p.lead && <span className="mt-0.5 block text-[13px] text-ink-3">{p.lead.clientName}</span>}</span>; } },
            ]}
            actions={(p) => (
              <>
                {!p.lead && <button type="button" onClick={() => setAnswered(p)} className="btn-secondary btn-sm">Client answered</button>}
                {!p.lead && !p.viewedOn && <IconButton icon={Eye} label="Mark as viewed" disabled={busy} onClick={() => run(() => proposalsAPI.update(p._id, { viewed: true }), 'Marked as viewed')} />}
                <IconButton icon={Pencil} label={`Edit ${p.title}`} onClick={() => setEditing(p)} />
                {!p.lead && <IconButton icon={Trash2} label={`Delete ${p.title}`} disabled={busy} onClick={() => remove(p)} />}
              </>
            )}
            empty={<Empty title={data.proposals.length ? 'No proposals here' : `No proposals in ${formatMonth(month)}`}>{data.proposals.length ? undefined : 'Log each proposal when you send it. When the client answers, one press makes it a lead.'}</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
