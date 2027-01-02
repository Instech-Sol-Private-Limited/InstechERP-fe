'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Ban, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { prospectsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { CHANNELS, LEAD_STATUSES, LEAD_TONES, OUTCOMES, WHY_CLOSED, goesOn, inDays, namesFor, outcomesOf } from '../../lib/bd';
import { dayText } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput, Stat, Stats, Tabs } from '../ui';
import Contact from './Contact';

const FIELDS = ['name', 'company', 'position', 'email', 'phone', 'linkedin', 'website', 'country', 'niche', 'list', 'note'];
const SHOW = [['due', 'To do today'], ['new', 'Not contacted'], ['waiting', 'Waiting'], ['lead', 'Became leads'], ['closed', 'Closed']];
const EMPTY = {
  due: ['Nobody to try again today', 'Start with the people under "Not contacted".'],
  new: ['Nobody new on the list', 'Add people one by one, or bring in a whole list from a sheet.'],
  waiting: ['Nobody is waiting', 'After each try you choose when to try again. They wait here until that day.'],
  lead: ['No leads from outreach yet'],
  closed: ['Nobody was closed'],
};

function ProspectForm({ person, data, onClose, onSave }) {
  const edit = !!person._id;
  return (
    <RecordForm
      title={edit ? `Edit ${person.name}` : 'Add a contact'}
      description={edit ? undefined : 'Somebody you want to reach. One of email, phone or LinkedIn is enough'}
      submitLabel={edit ? 'Save changes' : 'Add to the list'}
      initial={{ ...Object.fromEntries(FIELDS.map((k) => [k, person[k] || ''])), by: person.by?._id || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'name', label: 'Name', required: true, maxLength: 120 },
          { name: 'company', label: 'Company', optional: true, maxLength: 120 },
          { name: 'position', label: 'Position', optional: true, maxLength: 120, placeholder: 'Founder' },
          { name: 'country', label: 'Country', optional: true, maxLength: 80 },
          { name: 'linkedin', label: 'LinkedIn profile', type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://www.linkedin.com/in/…' },
          { name: 'phone', label: 'Phone', type: 'tel', optional: true, maxLength: 40 },
          { name: 'email', label: 'Email', type: 'email', optional: true, maxLength: 200 },
        ] },
        { title: 'Why them', fields: [
          { name: 'niche', label: 'Niche', options: namesFor(data.niches, person.niche, 'Not chosen') },
          { name: 'list', label: 'Found in', optional: true, maxLength: 80, placeholder: 'Shopify stores UK' },
          { name: 'website', label: 'Website', type: 'url', wide: true, optional: true, maxLength: 500 },
          { name: 'note', label: 'What we can help them with', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        ] },
        data.manages && { title: 'Contacted by', fields: [{ name: 'by', label: 'Person', wide: true, options: [['', edit ? 'No change' : 'Me'], ...data.people.map((p) => [p._id, p.name])] }] },
      ].filter(Boolean)}
    />
  );
}

// The channel somebody is most likely to use now: the one of the last time, or the first one we have an address for.
const usualChannel = (p) => p.touches[p.touches.length - 1]?.channel || (p.linkedin ? 'linkedin' : p.phone ? 'call' : 'email');

function TouchForm({ person, data, onClose, onSave }) {
  const channel = usualChannel(person);
  const tries = person.touches.length;
  return (
    <RecordForm
      title={`Contact ${person.name}`}
      description={tries + 1 >= data.outreachTries ? `This is try ${tries + 1}. If they do not answer now, close them and use the time for somebody else` : [person.position, person.company].filter(Boolean).join(', ') || undefined}
      submitLabel="Save"
      initial={{ channel, outcome: outcomesOf(channel)[0][0], text: '', title: '', day: data.today, nextOn: inDays(data.today, data.outreachDays) }}
      derive={(patch) => (patch.channel ? { outcome: outcomesOf(patch.channel)[0][0] } : {})}
      onClose={onClose}
      onSave={onSave}
      sections={(f) => [
        { fields: [
          { name: 'reach', wide: true, render: () => <div className="rounded-lg bg-ink/[.04] px-4 py-3"><Contact person={person} />{person.note && <p className="mt-2 text-ink-2">{person.note}</p>}</div> },
          { name: 'channel', label: 'How', options: CHANNELS },
          { name: 'outcome', label: 'What happened', options: outcomesOf(f.channel), hint: { interested: 'They move to the leads, with everything you know about them', stop: 'Nobody can add them again' }[f.outcome] },
          f.outcome === 'interested' && { name: 'title', label: 'What they need', wide: true, optional: true, maxLength: 300 },
          { name: 'text', label: f.outcome === 'interested' ? 'What they said' : 'Note', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          { name: 'day', label: 'On', type: 'date', required: true, max: data.today },
          goesOn(f.outcome) && { name: 'nextOn', label: 'Try again on', type: 'date', required: true, min: data.today },
        ] },
        tries > 0 && { title: 'Before this', fields: [{ name: 'before', wide: true, render: () => <Tries list={person.touches} /> }] },
      ].filter(Boolean)}
    />
  );
}

const Tries = ({ list }) => (
  <ol className="space-y-3">
    {[...list].reverse().map((t) => <li key={t._id}><span className="text-[13px] text-ink-3">{[dayText(t.day), labelOf(CHANNELS, t.channel), t.by?.name].filter(Boolean).join(', ')}</span><span className="block">{labelOf(OUTCOMES, t.outcome)}</span>{t.text && <span className="block whitespace-pre-wrap text-ink-2">{t.text}</span>}</li>)}
  </ol>
);

export default function OutreachPanel() {
  const router = useRouter();
  const confirm = useConfirm();
  const [show, setShow] = useState('due');
  const [person, setPerson] = useState('');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const { data, failed, busy, load, run } = useRecords(() => prospectsAPI.list({ show, ...(person && { person }), ...(q && { q }) }));
  const [form, setForm] = useState(null); // ['edit' | 'touch' | 'close', somebody]
  useAddParam(() => setForm(['edit', {}]));
  useEffect(() => {
    const wait = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(wait);
  }, [query]);
  // The server looks through the whole list, which can be thousands of people.
  const [asked, setAsked] = useState('due||');
  const wanted = `${show}|${person}|${q}`;
  useEffect(() => {
    if (wanted === asked) return;
    setAsked(wanted);
    load(true);
  }, [wanted, asked, load]);
  if (failed) return <LoadError what="the outreach list" onRetry={load} />;
  if (!data) return <PageLoading />;

  const { stats, counts } = data;
  const close = () => setForm(null);
  const [what, who] = form || [];
  const touch = async (f) => {
    let lead;
    const done = await run(async () => { lead = (await prospectsAPI.touch(who._id, f)).data.data.lead; }, f.outcome === 'interested' ? 'Added to the leads' : 'Saved');
    if (done && lead) router.push(`/bd?tab=leads&open=${lead}`);
    return done;
  };
  const remove = async (p) => {
    if (await confirm({ title: `Delete ${p.name}?`, body: 'Their notes go too.' })) run(() => prospectsAPI.delete(p._id), 'Deleted');
  };
  const current = data.show === show;
  const last = (p) => p.touches[p.touches.length - 1];
  const [title, text] = EMPTY[show];
  return (
    <>
      {what === 'edit' && <ProspectForm person={who} data={data} onClose={close} onSave={(f) => run(() => (who._id ? prospectsAPI.update(who._id, f) : prospectsAPI.create(f)), who._id ? 'Saved' : 'Added to the list')} />}
      {what === 'touch' && <TouchForm person={who} data={data} onClose={close} onSave={touch} />}
      {what === 'close' && (
        <RecordForm title={`Close ${who.name}`} description="You stop trying. They stay on the list, so nobody starts again by accident" submitLabel="Close" initial={{ closedWhy: 'no_answer' }} onClose={close} onSave={(f) => run(() => prospectsAPI.close(who._id, f.closedWhy), 'Closed')}
          sections={[{ fields: [{ name: 'closedWhy', label: 'Why', wide: true, options: WHY_CLOSED }] }]} />
      )}
      <PageHeader
        title="Outreach"
        description="People we write to on LinkedIn, call or email"
        actions={<><Link href="/data?import=prospects" className="btn-secondary">Bring in a list</Link><button type="button" onClick={() => setForm(['edit', {}])} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add a contact</button></>}
      />
      <div className="space-y-6">
        <Stats>
          <Stat label="People contacted today" value={stats.today.reached} note={CHANNELS.map(([id, name]) => [stats.today.channels.find((c) => c.channel === id).reached, name]).filter(([n]) => n).map(([n, name]) => `${n} ${name}`).join(', ') || undefined} />
          <Stat label="This month" value={stats.month.reached} note={`${stats.month.touches} tries`} />
          <Stat label="Answered this month" value={stats.month.answered} note={stats.month.answerRate === null ? undefined : `${stats.month.answerRate}% of the people`} />
          <Stat label="Interested this month" value={stats.month.interested} href="/bd?tab=leads" />
        </Stats>
        <Tabs label="Which people" value={show} onChange={setShow} items={SHOW.map(([id, name]) => [id, name, counts[id]])} />
        <Card flush>
          <div className="filters border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search names, companies or lists" />
            {data.people.length > 1 && <select aria-label="Person" className="input w-auto" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{data.people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>}
          </div>
          <DataTable
            label="Outreach"
            rows={current ? data.prospects : []}
            columns={[
              { label: 'Person', cell: (p) => <span className="block min-w-0 md:max-w-xs"><span className="font-medium">{p.name}</span><span className="block text-[13px] text-ink-3">{[p.position, p.company, p.country].filter(Boolean).join(', ')}</span></span> },
              { label: 'Contact', cell: (p) => <Contact person={p} /> },
              { label: 'Last try', cell: (p) => (last(p) ? <span>{labelOf(CHANNELS, last(p).channel)}, {dayText(last(p).day)}<span className="block text-[13px] text-ink-3">{labelOf(OUTCOMES, last(p).outcome)}</span></span> : 'Not yet') },
              { label: 'Tries', right: true, cell: (p) => p.touches.length },
              ['due', 'waiting'].includes(show) && { label: 'Try again', cell: (p) => <span className={`whitespace-nowrap ${p.nextOn < data.today ? 'text-bad' : ''}`}>{dayText(p.nextOn)}</span> },
              show === 'new' && { label: 'Found in', cell: (p) => p.list || '—' },
              show === 'lead' && { label: 'Lead', cell: (p) => (p.lead ? <Link href={`/bd?tab=leads&open=${p.lead._id}`}><Badge tone={LEAD_TONES[p.lead.status]} dot>{labelOf(LEAD_STATUSES, p.lead.status)}</Badge></Link> : '—') },
              show === 'closed' && { label: 'Why', cell: (p) => <span>{labelOf(WHY_CLOSED, p.closedWhy)}<span className="block text-[13px] text-ink-3">{dayText(p.closedOn)}</span></span> },
              data.manages && { label: 'By', cell: (p) => p.by?.name || 'Nobody' },
            ].filter(Boolean)}
            actions={(p) => (
              <>
                {p.status === 'open' && <button type="button" onClick={() => setForm(['touch', p])} className="btn-secondary btn-sm">Log a try</button>}
                {p.status === 'open' && <IconButton icon={Ban} label={`Close ${p.name}`} onClick={() => setForm(['close', p])} />}
                {p.status === 'closed' && (p.closedWhy !== 'stop' || data.manages) && <IconButton icon={Undo2} label={`Open ${p.name} again`} disabled={busy} onClick={() => run(() => prospectsAPI.reopen(p._id), 'Open again')} />}
                <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setForm(['edit', p])} />
                {data.manages && !p.lead && p.closedWhy !== 'stop' && <IconButton icon={Trash2} label={`Delete ${p.name}`} disabled={busy} onClick={() => remove(p)} />}
              </>
            )}
            empty={current ? <Empty title={q || person ? 'Nobody found' : title}>{q || person ? undefined : text}</Empty> : <p className="p-5 text-ink-3">Loading…</p>}
          />
          {current && counts[show] > data.prospects.length && <p className="border-t border-line p-4 text-[13px] text-ink-3">The first {data.prospects.length} of {counts[show]}. Search to find the others.</p>}
        </Card>
      </div>
    </>
  );
}
