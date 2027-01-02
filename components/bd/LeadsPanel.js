'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { leadsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { LEAD_STATUSES, LEAD_TONES, LOST, handoverLink, isOpen, teamOf } from '../../lib/bd';
import { BD_TEAMS } from '../../lib/roles';
import { formatMoney } from '../../lib/currency';
import { dayText, projectLink } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Tabs } from '../ui';
import LeadForm from './LeadForm';
import LeadView from './LeadView';

const FILTERS = { open: isOpen, won: (l) => l.status === 'won', dead: (l) => l.status === 'dead' };
const EMPTY = {
  open: ['No open leads', 'When somebody answers a proposal, writes on Fiverr or is interested after a call, they show up here.'],
  won: ['No clients won yet'],
  dead: ['No dead leads'],
};
const personOf = (l) => l.bd?.name || l.bdName || 'Nobody yet';

export default function LeadsPanel() {
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(leadsAPI.list);
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState(FILTERS[params.get('show')] ? params.get('show') : 'open');
  const [person, setPerson] = useState('');
  const [team, setTeam] = useState('');
  const [query, setQuery] = useState('');
  useAddParam(() => setAdding(true));
  if (failed) return <LoadError what="the leads" onRetry={load} />;
  if (!data) return <PageLoading />;

  const opened = params.get('open');
  if (opened) {
    const lead = data.leads.find((l) => l._id === opened);
    return lead ? <LeadView key={lead._id} lead={lead} data={data} busy={busy} run={run} /> : <Card><Empty title="This lead is not here" action={<Link href="/bd?tab=leads" className="btn-secondary">All leads</Link>}>It was deleted, or somebody else handles it.</Empty></Card>;
  }

  const names = [...new Set(data.leads.map(personOf))].sort();
  const rows = data.leads
    .filter((l) => FILTERS[show](l) && (!team || teamOf(l) === team) && (!person || personOf(l) === person) && `${l.clientName} ${l.title} ${l.niche} ${l.project?.name || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (show === 'open' ? String(a.followUpOn || '9').localeCompare(String(b.followUpOn || '9')) : !!a.project - !!b.project || String(b.closedOn).localeCompare(String(a.closedOn))));
  const [title, text] = EMPTY[show];
  return (
    <>
      {adding && <LeadForm lead={{}} data={data} onClose={() => setAdding(false)} onSave={(f) => run(() => leadsAPI.create(f), 'Added to the leads')} />}
      <PageHeader title="Leads" description="Clients who answered, until they are handed over or dead" actions={<button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add a client</button>} />
      <Tabs label="Which leads" className="mb-6" value={show} onChange={setShow} items={[['open', 'Open'], ['won', 'Won'], ['dead', 'Dead']].map(([id, label]) => [id, label, data.leads.filter(FILTERS[id]).length])} />
      <Card flush>
        <div className="filters border-b border-line p-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search clients or jobs" />
          {data.teams.length > 1 && <select aria-label="Team" className="input w-auto" value={team} onChange={(e) => setTeam(e.target.value)}><option value="">All teams</option>{BD_TEAMS.filter(([id]) => data.teams.includes(id)).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>}
          {names.length > 1 && <select aria-label="Person" className="input w-auto" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>}
        </div>
        <DataTable
          label="Leads"
          rows={rows}
          columns={[
            { label: 'Client', cell: (l) => <span className="block md:max-w-xs"><Link href={`/bd?tab=leads&open=${l._id}`} className="stretch font-medium">{l.clientName}</Link><span className="block text-[13px] text-ink-3">{l.title || l.project?.name || l.niche}</span></span> },
            { label: 'Status', cell: (l) => <Badge tone={LEAD_TONES[l.status]} dot>{labelOf(LEAD_STATUSES, l.status)}</Badge> },
            show === 'open' && { label: 'Follow up', cell: (l) => <span className={`whitespace-nowrap ${l.followUpOn < data.today ? 'text-bad' : ''}`}>{l.followUpOn ? dayText(l.followUpOn) : 'No date'}{l.followUpOn === data.today && ', today'}</span> },
            show === 'open' && { label: 'Last note', cell: (l) => (l.notes.length ? <span className="line-clamp-2 md:max-w-xs">{l.notes[l.notes.length - 1].text}</span> : '—') },
            show === 'won' && { label: 'Won on', cell: (l) => dayText(l.closedOn) },
            show === 'won' && { label: 'Project', cell: (l) => (l.project ? <Link href={projectLink(l.project._id)} className="relative hover:underline">{l.project.name}</Link> : <Link href={handoverLink(l._id)} className="relative link">Hand over</Link>) },
            show === 'dead' && { label: 'Why', cell: (l) => <span>{l.lostWhy ? labelOf(LOST, l.lostWhy) : 'Not noted'}<span className="block text-[13px] text-ink-3">{dayText(l.closedOn)}</span></span> },
            names.length > 1 && { label: 'Person', cell: personOf },
            { label: 'Team', cell: (l) => <span>{labelOf(BD_TEAMS, teamOf(l))}{l.profile && <span className="block text-[13px] text-ink-3">{l.profile}</span>}</span> },
            { label: 'Worth', right: true, cell: (l) => (l.value ? formatMoney(l.value, l.currency) : '—') },
          ].filter(Boolean)}
          empty={<Empty title={query || person || team ? 'Nothing found' : title}>{query || person || team ? undefined : text}</Empty>}
        />
      </Card>
    </>
  );
}
