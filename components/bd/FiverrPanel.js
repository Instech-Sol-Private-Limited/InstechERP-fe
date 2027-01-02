'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { bdAPI, leadsAPI, proposalsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { ALL_SOURCES, CLOSED, LEAD_STATUSES, LEAD_TONES, MONEY_UNITS, handoverLink, inDays, namesFor } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { formatMonth, localToday } from '../../lib/people';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import MonthPicker from '../MonthPicker';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput, Segmented, Stat, Stats } from '../ui';

const WHAT = [['message', 'A buyer wrote to us'], ['order', 'A buyer ordered a gig'], ['offer', 'We sent an offer']];
const named = (list, field) => (list.length ? { ...field, options: namesFor(list, field.current, field.empty) } : { ...field, maxLength: 60 });

// Everything that happens on Fiverr starts here. A buyer becomes a lead, an order is won at once, an offer waits for an answer.
function FiverrForm({ offer, data, onClose, onSave }) {
  const edit = !!offer._id;
  const usual = data.profiles.length === 1 ? data.profiles[0] : '';
  const initial = {
    what: edit ? 'offer' : 'message', day: offer.sentOn || data.today, profile: offer.profile || usual, gig: offer.gig || '', title: offer.title || '', clientName: '', country: offer.country || '', niche: '', offer: offer.offer || '', link: offer.link || '',
    value: '', currency: 'USD', followUpOn: inDays(data.today, 1), note: '', closedWhy: offer.closedWhy || '', person: offer.by?._id || '',
  };
  const save = (f) => {
    if (f.what === 'offer') return onSave({ offer: { ...(!edit && { team: 'fiverr' }), sentOn: f.day, profile: f.profile, gig: f.gig, title: f.title, country: f.country, offer: f.offer, link: f.link, by: f.person, ...(edit && { closedWhy: f.closedWhy }) } });
    return onSave({ buyer: { team: 'fiverr', source: f.what, repliedOn: f.day, profile: f.profile, gig: f.gig, title: f.title, clientName: f.clientName, country: f.country, niche: f.niche, value: f.value, currency: f.currency, note: f.note, bd: f.person, ...(f.what === 'message' && { followUpOn: f.followUpOn }) } });
  };
  return (
    <RecordForm
      title={edit ? 'Edit offer' : 'Add from Fiverr'}
      submitLabel={edit ? 'Save changes' : 'Add'}
      initial={initial}
      onClose={onClose}
      onSave={save}
      sections={(f) => [
        { fields: [
          !edit && { name: 'what', label: 'What happened', options: WHAT, wide: true, hint: { message: 'They go to the leads, so nobody forgets to answer', order: 'It counts as won. Next you hand it over to the project manager', offer: 'When the buyer answers, one press makes it a lead' }[f.what] },
          f.what !== 'offer' && { name: 'clientName', label: "The buyer's name on Fiverr", required: true, maxLength: 120 },
          named(data.profiles, { name: 'profile', label: 'Our Fiverr account', required: true, current: initial.profile, hint: data.profiles.length ? undefined : 'The BD Manager can set up a list in BD settings' }),
          named(data.gigs, { name: 'gig', label: 'Gig', optional: true, current: initial.gig, empty: 'Not about one gig' }),
          { name: 'day', label: { message: 'They wrote on', order: 'Ordered on', offer: 'Sent on' }[f.what], type: 'date', required: true, max: data.today },
          { name: 'title', label: 'What they need', wide: true, required: f.what === 'offer', optional: f.what !== 'offer', maxLength: 300 },
          { name: 'country', label: 'Country', optional: true, maxLength: 80 },
          f.what === 'offer' && { name: 'offer', label: 'What we offered', optional: true, maxLength: 120, placeholder: '$300 in 7 days' },
          f.what === 'offer' && { name: 'link', label: 'Link', type: 'url', wide: true, optional: true, maxLength: 500 },
          f.what !== 'offer' && { name: 'niche', label: 'Niche', options: namesFor(data.niches, '', 'Not chosen') },
          f.what !== 'offer' && { name: 'value', label: f.what === 'order' ? 'What the order is worth' : 'What it could be worth', type: 'number', required: f.what === 'order', optional: f.what !== 'order', hint: f.what === 'order' ? "The full price, before Fiverr's fee" : undefined },
          f.what !== 'offer' && { name: 'currency', label: 'Currency', options: MONEY_UNITS },
          f.what === 'message' && { name: 'followUpOn', label: 'Follow up on', type: 'date', required: true },
          f.what !== 'offer' && { name: 'note', label: 'What they said', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          edit && !offer.lead && { name: 'closedWhy', label: 'Closed', options: CLOSED },
        ] },
        data.manages && { title: 'Handled by', fields: [{ name: 'person', label: 'Person', wide: true, options: [['', edit && !offer.by ? offer.byName || 'Nobody' : 'Me'], ...data.people.map((p) => [p._id, p.name])] }] },
      ].filter(Boolean)}
    />
  );
}

function AnsweredForm({ offer, data, onClose, onSave }) {
  return (
    <RecordForm
      title="The buyer answered"
      description={offer.title}
      submitLabel="Add to the leads"
      initial={{ clientName: '', repliedOn: data.today, niche: '', offer: offer.offer || '', note: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'clientName', label: "The buyer's name on Fiverr", required: true, maxLength: 120 },
        { name: 'repliedOn', label: 'Answered on', type: 'date', required: true, min: offer.sentOn, max: data.today },
        { name: 'niche', label: 'Niche', options: namesFor(data.niches, '', 'Not chosen') },
        { name: 'offer', label: 'What we offered', optional: true, maxLength: 120 },
        { name: 'note', label: 'What they said', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
      ] }]}
    />
  );
}

const SHOW = [['all', 'All'], ['buyers', 'Buyers'], ['offers', 'Offers']];

export default function FiverrPanel() {
  const [month, setMonth] = useState(localToday().slice(0, 7));
  return <Fiverr key={month} month={month} setMonth={setMonth} />;
}

function Fiverr({ month, setMonth }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(() => bdAPI.fiverr(month));
  const [editing, setEditing] = useState(null);
  const [answered, setAnswered] = useState(null);
  const [show, setShow] = useState('all');
  const [person, setPerson] = useState('');
  const [query, setQuery] = useState('');
  useAddParam(() => setEditing({}));
  if (failed) return <LoadError what="Fiverr" onRetry={load} />;
  if (!data) return <PageLoading />;

  const all = [
    ...data.buyers.map((l) => ({ _id: l._id, kind: 'buyer', day: l.repliedOn, client: l.clientName, title: l.title, profile: l.profile, gig: l.gig, who: l.bd?.name || l.bdName || 'Nobody', how: labelOf(ALL_SOURCES, l.source), lead: l })),
    ...data.offers.map((p) => ({ _id: p._id, kind: 'offer', day: p.sentOn, client: p.lead?.clientName || '', title: p.title, profile: p.profile, gig: p.gig, who: p.by?.name || p.byName || 'Nobody', how: 'Offer sent', lead: p.lead, offer: p })),
  ].sort((a, b) => b.day.localeCompare(a.day));
  const names = [...new Set(all.map((r) => r.who))].sort();
  const mine = all.filter((r) => !person || r.who === person);
  const rows = mine.filter((r) => (show === 'all' || `${r.kind}s` === show) && `${r.client} ${r.title} ${r.gig} ${r.profile}`.toLowerCase().includes(query.trim().toLowerCase()));
  const isWon = (r) => r.lead?.status === 'won';
  const won = mine.filter(isWon);
  const buyers = mine.filter((r) => r.kind === 'buyer').length;
  const offers = mine.length - buyers;
  const replies = mine.filter((r) => r.kind === 'offer' && r.lead).length;
  // Each currency on its own, so nothing is converted here.
  const worth = (list) => MONEY_UNITS.map(([unit]) => [unit, list.reduce((s, r) => s + (r.lead.currency === unit ? r.lead.value || 0 : 0), 0)]).filter(([, n]) => n > 0).map(([unit, n]) => formatMoney(n, unit)).join(' and ');
  const gigs = [...new Set(mine.map((r) => r.gig).filter(Boolean))].map((gig) => { const own = mine.filter((r) => r.gig === gig); return { gig, all: own.length, won: own.filter(isWon).length, worth: worth(own.filter(isWon)) }; }).sort((a, b) => b.won - a.won || b.all - a.all);

  const save = async ({ offer, buyer }) => {
    if (offer) return run(() => (editing._id ? proposalsAPI.update(editing._id, offer) : proposalsAPI.create(offer)), editing._id ? 'Saved' : 'Offer added');
    let id;
    const done = await run(async () => { id = (await leadsAPI.create(buyer)).data.data._id; }, buyer.source === 'order' ? 'Won. Now hand the project over' : 'Added to the leads');
    if (done && buyer.source === 'order') router.push(`/bd?tab=leads&open=${id}`);
    return done;
  };
  const answer = async (form) => {
    let id;
    const done = await run(async () => { id = (await proposalsAPI.answered(answered._id, form)).data.data._id; }, 'Added to the leads');
    if (done) router.push(`/bd?tab=leads&open=${id}`);
    return done;
  };
  const remove = async (p) => {
    if (await confirm({ title: 'Delete this offer?', body: p.title })) run(() => proposalsAPI.delete(p._id), 'Deleted');
  };

  return (
    <>
      {editing && <FiverrForm offer={editing} data={data} onClose={() => setEditing(null)} onSave={save} />}
      {answered && <AnsweredForm offer={answered} data={data} onClose={() => setAnswered(null)} onSave={answer} />}
      <PageHeader
        title="Fiverr"
        description="Buyers who wrote or ordered, and the offers we sent"
        actions={<><MonthPicker value={month} max={localToday().slice(0, 7)} onChange={setMonth} /><button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add from Fiverr</button></>}
      />
      <div className="space-y-6">
        <Stats>
          <Stat label="Buyers who came to us" value={buyers} note={month === data.today.slice(0, 7) ? `${mine.filter((r) => r.kind === 'buyer' && r.day === data.today).length} today` : formatMonth(month)} />
          <Stat label="Offers sent" value={offers} note={offers ? `${replies} answered` : undefined} />
          <Stat label="Won" value={won.length} note={mine.length ? `${Math.round((won.length / mine.length) * 100)}% of all` : undefined} />
          <Stat label="Worth" value={worth(won) || formatMoney(0)} note="Before Fiverr's fee" />
        </Stats>
        <Card flush>
          <div className="filters border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search buyers or gigs" />
            {names.length > 1 && <select aria-label="Person" className="input w-auto" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>}
            <div className="max-w-full overflow-x-auto"><Segmented label="What to show" items={SHOW} value={show} onChange={setShow} /></div>
          </div>
          <DataTable
            label="Fiverr"
            rows={rows}
            columns={[
              { label: 'Buyer', cell: (r) => <span className="block min-w-0 md:max-w-sm">{r.lead ? <Link href={`/bd?tab=leads&open=${r.lead._id}`} className="font-medium hover:underline">{r.client}</Link> : <span className="font-medium">{r.title}</span>}{r.lead && r.title && <span className="block text-[13px] text-ink-3">{r.title}</span>}</span> },
              { label: 'What happened', cell: (r) => <span>{r.how}<span className="block text-[13px] text-ink-3">{dayText(r.day)}{names.length > 1 && `, ${r.who}`}</span></span> },
              { label: 'Gig', cell: (r) => <span>{r.gig || '—'}<span className="block text-[13px] text-ink-3">{r.profile}</span></span> },
              { label: 'Result', cell: (r) => (r.lead ? <Badge tone={LEAD_TONES[r.lead.status]} dot>{labelOf(LEAD_STATUSES, r.lead.status)}</Badge> : <Badge tone="plain" dot>{r.offer.closedWhy ? labelOf(CLOSED, r.offer.closedWhy) : 'No answer yet'}</Badge>) },
              { label: 'Worth', right: true, cell: (r) => (r.lead?.value ? formatMoney(r.lead.value, r.lead.currency) : r.offer?.offer || '—') },
            ]}
            actions={(r) => (
              <>
                {isWon(r) && !r.lead.project && <Link href={handoverLink(r.lead._id)} className="btn-secondary btn-sm">Hand over</Link>}
                {r.offer && !r.lead && <button type="button" onClick={() => setAnswered(r.offer)} className="btn-secondary btn-sm">Buyer answered</button>}
                {r.offer && <IconButton icon={Pencil} label={`Edit ${r.title}`} onClick={() => setEditing(r.offer)} />}
                {r.offer && !r.lead && <IconButton icon={Trash2} label={`Delete ${r.title}`} disabled={busy} onClick={() => remove(r.offer)} />}
              </>
            )}
            empty={<Empty title={all.length ? 'Nothing found' : `Nothing from Fiverr in ${formatMonth(month)}`}>{all.length ? undefined : 'Add each buyer who writes or orders, and each offer you send.'}</Empty>}
          />
        </Card>
        {gigs.length > 0 && (
          <Card title="Which gigs bring work" flush>
            <DataTable label="Gigs" rows={gigs} rowKey={(g) => g.gig} columns={[{ label: 'Gig', cell: (g) => <span className="font-medium">{g.gig}</span> }, { label: 'Buyers and offers', right: true, cell: (g) => g.all }, { label: 'Won', right: true, cell: (g) => g.won }, { label: 'Worth', right: true, cell: (g) => g.worth || '—' }]} />
          </Card>
        )}
      </div>
    </>
  );
}
