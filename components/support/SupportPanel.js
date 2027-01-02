'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { supportAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { dayText, hoursText } from '../../lib/delivery';
import { plural, shiftDays, shiftHours } from '../../lib/people';
import { KIND_NAMES, isOpen, planState } from '../../lib/support';
import { Badge, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented, Stat, Stats, Tabs } from '../ui';
import { PlanForm, TicketForm } from './forms';
import TicketView, { Due, PriorityBadge, StateBadge } from './TicketView';

const SHOW = { open: (t) => ['new', 'in_progress'].includes(t.status), waiting: (t) => t.status === 'waiting', solved: (t) => t.status === 'solved', closed: (t) => t.status === 'closed' };
const NOTHING = { open: 'No open tickets', waiting: 'Nobody waits for a client', solved: 'No solved tickets to close', closed: 'Nothing closed in the last 90 days' };

function Tickets({ data, onOpen }) {
  const [show, setShow] = useState('open');
  const [project, setProject] = useState('');
  const [query, setQuery] = useState('');
  const { tickets, manages } = data;
  const names = [...new Map(tickets.map((t) => [t.project._id, t.project.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const count = (key) => tickets.filter(SHOW[key]).length;
  const rows = tickets
    .filter((t) => SHOW[show](t) && (!project || t.project._id === project) && `${t.title} ${t.contact}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (a.clock && b.clock ? new Date(a.clock.due) - new Date(b.clock.due) : new Date(b.solvedAt || b.createdAt) - new Date(a.solvedAt || a.createdAt)));
  return (
    <Card flush>
      <div className="filters border-b border-line p-4">
        <SearchInput value={query} onChange={setQuery} placeholder="Search tickets" />
        {names.length > 1 && <select aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)} className="input w-auto max-w-full"><option value="">All projects</option>{names.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>}
        <div className="max-w-full overflow-x-auto"><Segmented label="Which tickets" value={show} onChange={setShow} items={[['open', `Open (${count('open')})`], ['waiting', `Waiting (${count('waiting')})`], ['solved', `Solved (${count('solved')})`], ['closed', 'Closed']]} /></div>
      </div>
      <DataTable
        label="Client tickets"
        rows={rows}
        onOpen={onOpen}
        empty={<Empty title={query || project ? 'No ticket fits' : NOTHING[show]}>{show === 'open' && !query && !project && (manages ? 'Write down here what clients report after their project is delivered.' : 'Tickets that are given to you show up here.')}</Empty>}
        columns={[
          { label: 'Ticket', cell: (t) => <span className="block min-w-0"><span className="block break-words font-medium">{t.title}</span><span className="block text-[13px] text-ink-3">{[t.project.name, KIND_NAMES[t.kind]].join(', ')}{t.notCovered && !t.change && <span className="text-warn">, not in the plan</span>}</span></span> },
          { label: 'Priority', cell: (t) => <PriorityBadge priority={t.priority} /> },
          manages && { label: 'Who solves it', cell: (t) => t.assignee?.name || <span className="text-warn">Nobody yet</span> },
          { label: 'State', cell: (t) => <StateBadge status={t.status} /> },
          { label: show === 'closed' || show === 'solved' ? 'Result' : 'Due', cell: (t) => <Due ticket={t} /> },
        ].filter(Boolean)}
      />
    </Card>
  );
}

const ORDER = ['ending', 'running', 'ended', 'none'];
function Plans({ data, onEdit }) {
  const all = data.projects.map((p) => ({ ...p, state: planState(p.plan, data.today) })).sort((a, b) => ORDER.indexOf(a.state[0]) - ORDER.indexOf(b.state[0]) || (a.plan?.until || '').localeCompare(b.plan?.until || ''));
  const active = (p) => ['ending', 'running'].includes(p.state[0]);
  const [show, setShow] = useState(all.some(active) || !all.length ? 'active' : 'rest');
  const ending = all.filter((p) => p.state[0] === 'ending');
  const rows = all.filter((p) => active(p) === (show === 'active'));
  return (
    <>
      {ending.length > 0 && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">{plural(ending.length, 'plan ends', 'plans end')} in the next 30 days. A good moment for BD to offer a paid plan.</p>}
      <Card flush>
        <div className="border-b border-line p-4"><Segmented label="Which plans" value={show} onChange={setShow} items={[['active', `With support (${all.filter(active).length})`], ['rest', `Without support (${all.filter((p) => !active(p)).length})`]]} /></div>
        <DataTable
          label="Support plans"
          rows={rows}
          onOpen={onEdit}
          empty={<Empty title={show === 'active' ? 'No project has support now' : 'Every delivered project has support'}>{show === 'active' && 'A project gets 30 days of free support on the day it is delivered. Change that here, or add a paid plan.'}</Empty>}
          columns={[
            { label: 'Project', cell: (p) => <span className="block min-w-0"><span className="block break-words font-medium">{p.name}</span><span className="block text-[13px] text-ink-3">{[p.clientName, p.bd && `won by ${p.bd.name}`].filter(Boolean).join(', ')}</span></span> },
            { label: 'Support', cell: (p) => (p.plan ? <span className="whitespace-nowrap">{p.plan.kind === 'paid' ? 'Paid' : 'Free'}, until {dayText(p.plan.until)}</span> : '—') },
            { label: 'Hours this month', cell: (p) => <span className={`whitespace-nowrap ${p.plan?.hours && p.used >= p.plan.hours ? 'font-medium text-bad' : ''}`}>{p.plan?.hours ? `${hoursText(p.used)} of ${hoursText(p.plan.hours)}` : p.used ? hoursText(p.used) : '—'}</span> },
            { label: 'Open tickets', right: true, cell: (p) => p.open || '—' },
            { label: 'State', cell: (p) => <Badge tone={p.state[2]} dot>{p.state[1]}</Badge> },
          ]}
          actions={(p) => <button type="button" onClick={() => onEdit(p)} className="btn-secondary btn-sm">{p.plan ? 'Change' : 'Add plan'}</button>}
        />
      </Card>
    </>
  );
}

// For project managers and BD under Projects, for developers under Development with only their own tickets.
export default function SupportPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data, failed, busy, load, run } = useRecords(supportAPI.list);
  const [adding, setAdding] = useState(false);
  const [planning, setPlanning] = useState(null);
  useAddParam(() => setAdding(true), !!data?.manages && data.projects.length > 0);
  if (failed) return <LoadError what="the tickets" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { tickets, projects, manages, office } = data;
  const view = manages && params.get('view') === 'plans' ? 'plans' : 'tickets';
  const go = (more = '') => router.push(`${pathname}?tab=support${more}`, { scroll: false });
  const ticket = tickets.find((t) => t._id === params.get('open'));
  const running = tickets.filter((t) => t.clock);
  const late = running.filter((t) => t.clock.late).length;
  const soon = running.filter((t) => t.clock.soon).length;
  const solved = tickets.filter((t) => t.solvedAt);
  const open = tickets.filter(isOpen).length;

  return (
    <>
      {ticket && <TicketView key={ticket._id} ticket={ticket} data={data} busy={busy} run={run} onClose={() => go()} />}
      {adding && <TicketForm ticket={{}} projects={projects} onClose={() => setAdding(false)} onSave={(form) => run(() => supportAPI.create(form), 'Ticket added')} />}
      {planning && <PlanForm project={planning} data={data} onClose={() => setPlanning(null)} onSave={(form) => run(() => supportAPI.savePlan(planning._id, form), 'Plan saved')} />}
      <PageHeader title="Client support" description={manages ? 'What clients report after their project is delivered' : 'Client tickets that are given to you'} actions={manages && projects.length > 0 && <button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New ticket</button>} />
      {manages && !projects.length && !tickets.length ? <Card flush><Empty title="No project is delivered yet">As soon as one is, its client gets 30 days of free support, and what they report goes here.</Empty></Card> : (
        <div className="space-y-6">
          {manages && <Tabs label="Client support" value={view} onChange={(id) => go(id === 'plans' ? '&view=plans' : '')} items={[['tickets', 'Tickets', running.length], ['plans', 'Support plans', projects.filter((p) => p.plan?.until >= data.today).length]]} />}
          {view === 'plans' ? <Plans data={data} onEdit={setPlanning} /> : (
            <>
              <Stats>
                <Stat label="Open" value={running.length} />
                <Stat label="Late" value={late} tone={late ? 'bad' : undefined} note={soon ? `${soon} more due soon` : undefined} />
                <Stat label="Waiting for the client" value={open - running.length} />
                <Stat label="Solved in time" value={solved.length ? `${solved.filter((t) => !t.solvedLate).length} of ${solved.length}` : '—'} note="Last 90 days" />
              </Stats>
              <Tickets data={data} onOpen={(t) => go(`&open=${t._id}`)} />
            </>
          )}
          <p className="text-[13px] text-ink-3">Only office hours count: {shiftHours(office)}, {shiftDays(office)}, without holidays. The clock stands still while we wait for the client.</p>
        </div>
      )}
    </>
  );
}
