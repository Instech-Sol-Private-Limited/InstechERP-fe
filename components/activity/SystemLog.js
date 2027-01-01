'use client';

import { useState } from 'react';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, Loading, SearchInput } from '../ui';
import { Days, Facts, Pages, when } from './parts';
import { useLog } from './useLog';

const LEVELS = { Information: 'plain', Warning: 'warn', Error: 'bad', Fatal: 'bad' };
const HIDDEN = ['RequestId', 'Text', 'Problem'];
const NAMES = { Ms: 'Time in ms', Ip: 'Internet address', User: 'Who' };

export default function SystemLog() {
  const [filters, setFilters] = useState({ q: '', level: '', from: '', to: '', request: '' });
  const [open, setOpen] = useState(null);
  const { data, failed, setPage, load } = useLog('system', filters);
  const set = (change) => setFilters((now) => ({ ...now, ...change }));
  return (
    <>
      {open && (
        <SidePanel label="Event" title="Event" onClose={() => setOpen(null)}>
          <div className="space-y-5">
            <Badge tone={LEVELS[open.level]} dot>{open.level}</Badge>
            <p className="break-words font-medium">{open.message}</p>
            <Facts rows={[['On', when(open.at, true)], ...Object.entries(open.values).filter(([key]) => !HIDDEN.includes(key)).map(([key, value]) => [NAMES[key] || key, String(value)])]} />
            {open.error && <pre className="max-h-[50vh] overflow-auto rounded-lg bg-canvas p-4 text-[12px] leading-5">{open.error}</pre>}
            {open.request && <button type="button" onClick={() => { setFilters({ q: '', level: '', from: '', to: '', request: open.request }); setOpen(null); }} className="btn-secondary btn-sm">Show the same request</button>}
          </div>
        </SidePanel>
      )}
      <Card flush>
        <div className="filters border-b border-line p-4">
          <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Find an event" className="max-sm:col-span-2 sm:w-60" />
          <select aria-label="Level" value={filters.level} onChange={(e) => set({ level: e.target.value })} className="input max-sm:col-span-2 sm:w-44">
            <option value="">All levels</option>
            <option value="problems">Only problems</option>
            {Object.keys(LEVELS).map((level) => <option key={level}>{level}</option>)}
          </select>
          <Days filters={filters} set={set} />
          {filters.request && <button type="button" onClick={() => set({ request: '' })} className="btn-secondary btn-sm">All requests</button>}
        </div>
        {failed ? <LoadError what="the log" onRetry={load} /> : !data ? <Loading rows={8} /> : (
          <>
            <DataTable
              label="System log"
              sortable={false}
              rows={data.events}
              onOpen={setOpen}
              empty={<Empty title="Nothing matches">Try other words or other days.</Empty>}
              columns={[
                { label: 'Event', cell: (e) => <span className="block max-w-2xl break-words">{e.message}</span> },
                { label: 'Level', cell: (e) => <Badge tone={LEVELS[e.level]} dot>{e.level}</Badge> },
                { label: 'Who', cell: (e) => e.values.User || '—' },
                { label: 'When', cell: (e) => <span className="whitespace-nowrap">{when(e.at, true)}</span> },
              ]}
            />
            {data.total > 0 && <Pages data={data} setPage={setPage} what={data.total === 1 ? 'event' : 'events'} />}
          </>
        )}
      </Card>
    </>
  );
}
