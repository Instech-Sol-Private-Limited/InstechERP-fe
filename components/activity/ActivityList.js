'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useRecords } from '../../hooks/useRecords';
import { activityAPI } from '../../lib/api';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, Loading, SearchInput } from '../ui';
import DeletedRecord from './DeletedRecord';
import { ACTIONS, ActionBadge, Days, Facts, Pages, nameOf, summary, when, who } from './parts';
import { useLog } from './useLog';

const ALL = { q: '', action: '', by: '', kind: '', from: '', to: '', record: '' };
const STATES = { deleted: ['bad', 'Deleted'], restored: ['good', 'Restored'], gone: ['plain', 'Emptied with the ERP'] };

function Change({ change: c }) {
  if (c.kind !== 'set') return <p className="whitespace-pre-line break-words"><span className={c.kind === 'added' ? 'text-brand' : 'text-bad'}>{c.kind === 'added' ? 'Added: ' : 'Removed: '}</span>{c.kind === 'added' ? c.after : c.before}</p>;
  if (c.before === c.after) return <p>Changed. The value itself is never kept in the log.</p>;
  return (
    <div className="space-y-1">
      <p className="whitespace-pre-line break-words text-ink-3 line-through decoration-ink/30">{c.before || 'Empty'}</p>
      <p className="whitespace-pre-line break-words">{c.after || 'Empty'}</p>
    </div>
  );
}

function EntryPanel({ entry, onRecord, onDeleted, onClose }) {
  return (
    <SidePanel label={`${ACTIONS[entry.action]?.[1]} ${entry.kind}`} title={entry.kind || ACTIONS[entry.action]?.[1]} onClose={onClose}>
      <div className="space-y-6">
        <ActionBadge action={entry.action} />
        <Facts rows={[['By', who(entry)], ['On', when(entry.at, true)], ['Records', entry.count > 1 && entry.count], ['Internet address', entry.ip]]} />
        {entry.items.map((item, i) => (
          <section key={item.record || i} className="border-t border-line pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="min-w-0 break-words font-medium">{nameOf(item, entry.kind)}</h3>
              {item.record && (
                <span className="flex gap-2">
                  {item.state === 'restored' && <Badge tone="good" dot>Restored</Badge>}
                  {item.state === 'deleted' && <button type="button" onClick={() => onDeleted({ model: entry.model, id: item.record })} className="btn-secondary btn-sm">Open</button>}
                  <button type="button" onClick={() => onRecord(item, entry.kind)} className="btn-quiet btn-sm">History</button>
                </span>
              )}
            </div>
            {item.changes.length > 0 && (
              <dl className="space-y-3">
                {item.changes.map((c, at) => <div key={at} className="grid grid-cols-[130px_minmax(0,1fr)] gap-3"><dt className="break-words text-ink-3">{c.field}</dt><dd className="min-w-0"><Change change={c} /></dd></div>)}
              </dl>
            )}
          </section>
        ))}
      </div>
    </SidePanel>
  );
}

// Everything that was done, or with `deleted` only what was deleted, one row for each record.
export default function ActivityList({ deleted = false }) {
  const [filters, setFilters] = useState(ALL);
  const [about, setAbout] = useState('');
  const [open, setOpen] = useState(null);
  const [record, setRecord] = useState(null);
  const { data: choices } = useRecords(activityAPI.choices);
  const { data, failed, setPage, load } = useLog('list', { ...filters, ...(deleted && { action: 'deleted' }) });
  const set = (change) => setFilters((now) => ({ ...now, ...change }));
  const showHistory = (item, kind) => {
    setOpen(null);
    setAbout(nameOf(item, kind));
    setFilters({ ...ALL, record: item.record });
  };
  const on = Object.values(filters).some(Boolean);
  const rows = !data ? [] : deleted ? data.entries.flatMap((e) => e.items.map((item) => ({ ...e, item, _id: `${e._id} ${item.record}` }))) : data.entries;
  const empty = on
    ? <Empty title="Nothing matches">Try other words or other days.</Empty>
    : deleted ? <Empty title="Nothing was deleted yet">Whatever somebody deletes is kept and shows here.</Empty> : <Empty title="Nothing happened yet">What people do in the ERP shows here.</Empty>;
  return (
    <>
      {open && <EntryPanel entry={open} onRecord={showHistory} onDeleted={(r) => { setOpen(null); setRecord(r); }} onClose={() => setOpen(null)} />}
      {record && <DeletedRecord model={record.model} id={record.id} onRestored={load} onClose={() => setRecord(null)} />}
      <Card flush>
        {filters.record ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <p>All that happened to <span className="font-medium">{about}</span></p>
            <button type="button" onClick={() => setFilters(ALL)} className="btn-secondary btn-sm"><X size={15} strokeWidth={1.75} /> Show everything</button>
          </div>
        ) : (
          <div className="filters border-b border-line p-4">
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Find a record by name" className="max-sm:col-span-2 sm:w-60" />
            {!deleted && (
              <select aria-label="What was done" value={filters.action} onChange={(e) => set({ action: e.target.value })} className="input sm:w-40">
                <option value="">All actions</option>
                {Object.entries(ACTIONS).map(([key, [, label]]) => <option key={key} value={key}>{label}</option>)}
              </select>
            )}
            <select aria-label="Who did it" value={filters.by} onChange={(e) => set({ by: e.target.value })} className="input sm:w-44">
              <option value="">Everybody</option>
              {choices?.people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              <option value="erp">The ERP itself</option>
            </select>
            <select aria-label="Kind of record" value={filters.kind} onChange={(e) => set({ kind: e.target.value })} className={`input sm:w-44 ${deleted ? '' : 'max-sm:col-span-2'}`}>
              <option value="">All kinds</option>
              {choices?.kinds.map((k) => <option key={k.model} value={k.model}>{k.name}</option>)}
            </select>
            <Days filters={filters} set={set} />
          </div>
        )}
        {failed ? <LoadError what="the log" onRetry={load} /> : !data ? <Loading rows={8} /> : (
          <>
            <DataTable
              label={deleted ? 'Deleted records' : 'Activity'}
              sortable={false}
              rows={rows}
              onOpen={(r) => (deleted && r.item.state === 'deleted' ? setRecord({ model: r.model, id: r.item.record }) : setOpen(r))}
              empty={empty}
              columns={deleted ? [
                { label: 'Record', cell: (r) => <span className="block break-words font-medium">{nameOf(r.item, r.kind)}</span> },
                { label: 'Kind', cell: (r) => r.kind },
                { label: 'State', cell: (r) => <Badge tone={STATES[r.item.state]?.[0]} dot>{STATES[r.item.state]?.[1]}</Badge> },
                { label: 'Deleted by', cell: who },
                { label: 'Deleted on', cell: (r) => <span className="whitespace-nowrap">{when(r.at)}</span> },
              ] : [
                { label: 'Who', cell: (r) => <span className="font-medium">{who(r)}</span> },
                { label: 'What', cell: (r) => <ActionBadge action={r.action} /> },
                { label: 'Kind', cell: (r) => r.kind || '—' },
                { label: 'Record', full: true, cell: (r) => <span className="block max-w-md break-words">{summary(r) || '—'}{r.action === 'changed' && r.count === 1 && <span className="block text-[13px] text-ink-3">{[...new Set(r.items[0].changes.map((c) => c.field))].slice(0, 4).join(', ')}</span>}</span> },
                { label: 'When', cell: (r) => <span className="whitespace-nowrap">{when(r.at)}</span> },
              ]}
            />
            {data.total > 0 && <Pages data={data} setPage={setPage} what={data.total === 1 ? 'entry' : 'entries'} />}
          </>
        )}
      </Card>
    </>
  );
}
