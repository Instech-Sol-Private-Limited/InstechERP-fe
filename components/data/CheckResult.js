'use client';

import { plural } from '../../lib/people';
import { Badge, Card, DataTable, Stat, Stats } from '../ui';

const SHOWN = 300;

// What a file would do, or did: new rows, changes, and the rows that are left out with the reason.
export default function CheckResult({ result, done = false, compact = false }) {
  const { added, changed, skipped, problems, ignored = [], shown = [] } = result;
  const facts = [[done ? 'Added' : 'New', added], [done ? 'Changed' : 'To change', changed], ['Already here', skipped], ['Left out', problems.length, problems.length ? 'bad' : undefined]];
  return (
    <div className="space-y-5">
      {compact
        ? <p className="text-ink-2">{facts.filter(([, n]) => n).map(([label, n]) => `${label}: ${n}`).join(', ') || 'Nothing to add or change'}</p>
        : <Stats>{facts.map(([label, n, tone]) => <Stat key={label} label={label} value={n} tone={tone} />)}</Stats>}
      {ignored.length > 0 && <p className="text-[13px] text-ink-3">These columns are not read: {ignored.join(', ')}.</p>}
      {problems.length > 0 && (
        <Card flush title={`${plural(problems.length, 'row')} left out`} description={done ? 'Everything else is saved. Correct these rows and bring the file in again.' : 'Correct these in the file, or go on without them.'}>
          <DataTable
            label="Rows that are left out"
            sortable={false}
            rows={problems.slice(0, SHOWN)}
            rowKey={(p) => `${p.row} ${p.text}`}
            columns={[
              { label: 'Row', cell: (p) => <span className="font-medium">{p.row ? `Row ${p.row}` : 'After saving'}</span> },
              { label: 'For', cell: (p) => <span className="block min-w-0 break-words">{p.name || '—'}</span> },
              { label: 'What is wrong', full: true, cell: (p) => <span className="block min-w-0 break-words text-bad">{p.text}</span> },
            ]}
          />
        </Card>
      )}
      {shown.length > 0 && (
        <Card flush title="What would happen" description={added + changed > shown.length ? `The first ${shown.length} of ${added + changed}` : undefined}>
          <DataTable
            label="New and changed rows"
            sortable={false}
            rows={shown}
            rowKey={(r) => r.row}
            columns={[
              { label: 'Row', cell: (r) => <span className="block min-w-0 break-words font-medium">{r.name || `Row ${r.row}`}</span> },
              { label: 'Result', cell: (r) => <Badge tone={r.add ? 'good' : 'info'}>{r.add ? 'New' : 'Change'}</Badge> },
              { label: 'Details', full: true, cell: (r) => (r.add ? <span className="block break-words">{r.changes.map((c, i) => <span key={c.label}>{i ? ', ' : ''}<span className="text-ink-3">{c.label}:</span> {c.to}</span>)}</span> : <span className="block space-y-1">{r.changes.map((c) => <span key={c.label} className="block break-words"><span className="text-ink-3">{c.label}:</span> {c.from ? <><s className="text-ink-3">{c.from}</s> to </> : ''}<span className="font-medium text-ink">{c.to}</span></span>)}</span>) },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
