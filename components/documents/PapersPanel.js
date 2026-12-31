'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { shortDate, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../Confirm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person, SearchInput, Segmented } from '../ui';
import FileForm from './FileForm';

// How far somebody is, and in words what is left.
function Missing({ row: r, label, needed }) {
  if (!r.missing.length) return <Badge tone="good" dot>Complete</Badge>;
  const list = (keys) => keys.map((k) => label[k]).join(', ');
  const open = r.missing.filter((k) => !r.asked.includes(k));
  const asked = r.missing.filter((k) => r.asked.includes(k));
  const have = needed.length - r.missing.length;
  return (
    <span className="flex items-start gap-3">
      <span className="mt-1.5 flex shrink-0 gap-[3px]" role="img" aria-label={`${have} of ${needed.length} on file`}>{needed.map((k) => <span key={k} className={`h-2.5 w-[7px] rounded-[2px] ${r.missing.includes(k) ? 'bg-[#E1E5E3]' : 'bg-brand'}`} />)}</span>
      <span className="min-w-0">{open.length > 0 && <span className="block text-ink-2">{list(open)}</span>}{asked.length > 0 && <span className="block text-[13px] text-info">Asked for: {list(asked)}</span>}</span>
    </span>
  );
}

// HR's papers of every employee: what is missing, what runs out, and one button to ask for it.
export default function PapersPanel() {
  const router = useRouter();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(documentsAPI.papers);
  const [view, setView] = useState('missing');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(null);
  if (failed) return <LoadError what="the documents of the employees" onRetry={load} />;
  const rows = data?.rows || [];
  const label = Object.fromEntries((data?.categories || []).map((c) => [c.key, c.label]));
  const views = { missing: rows.filter((r) => r.missing.length), ending: rows.filter((r) => r.ending.length), all: rows };
  const shown = views[view].filter((r) => `${r.employeeName} ${r.department || ''} ${r.designation || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  // The contract comes from HR, so nobody is asked for it.
  const left = (r) => r.missing.filter((k) => k !== 'contract' && !r.asked.includes(k));
  const askable = rows.filter((r) => left(r).length);
  const ask = async (list) => {
    if (list.length > 1 && !(await confirm({ title: `Ask ${plural(list.length, 'person', 'people')} for what is missing?`, body: 'Each of them gets a request with their own list, and uploads it in their portal within 7 days. What was asked before is not asked again.', action: 'Ask them', danger: false }))) return;
    if (await run(() => documentsAPI.askForPapers(list.map((r) => r._id)), list.length > 1 ? 'They were asked' : `${list[0].employeeName} was asked`)) window.dispatchEvent(new Event('requests-changed'));
  };
  return (
    <>
      {adding && <FileForm info={adding.info} about="employee" record={adding.row._id} recordName={adding.row.employeeName} category={adding.row.missing[0]} onSaved={load} onClose={() => setAdding(null)} />}
      <PageHeader title="Employee documents" description={data && `Everybody needs: ${data.needed.map((k) => label[k]).join(', ')}`} actions={<button type="button" disabled={busy || !askable.length} onClick={() => ask(askable)} className="btn-primary">Ask for what is missing</button>} />
      <div className="filters mb-4">
        <SearchInput value={query} onChange={setQuery} placeholder="Search employees" />
        <Segmented label="Which employees" value={view} onChange={setView} items={[['missing', `Missing (${views.missing.length})`], ['ending', `Running out (${views.ending.length})`], ['all', 'Everybody']]} />
      </div>
      <Card flush>
        {!data ? <Loading /> : (
          <DataTable
            label="Employee documents"
            rows={shown}
            onOpen={(r) => router.push(`/hr?tab=employees&q=${encodeURIComponent(r.employeeName)}`)}
            columns={[
              { label: 'Employee', cell: (r) => <Person name={r.employeeName} detail={r.designation} /> },
              { label: 'On file', cell: (r) => r.count || '—' },
              { label: 'Missing', full: true, cell: (r) => <Missing row={r} label={label} needed={data.needed} /> },
              { label: 'Running out', wide: true, cell: (r) => (r.ending.length ? r.ending.map((d) => <Link key={d._id} href={`/documents/${d._id}`} className={`link block ${d.over ? 'text-bad' : ''}`}>{d.name}, {d.over ? 'ran out' : 'until'} {shortDate(d.expiresOn)}</Link>) : '—') },
            ]}
            actions={(r) => (
              <>
                {left(r).length > 0 && <button type="button" disabled={busy} onClick={() => ask([r])} className="btn-secondary btn-sm">Ask</button>}
                <IconButton icon={Upload} label={`Upload for ${r.employeeName}`} disabled={busy} onClick={() => run(async () => setAdding({ row: r, info: (await documentsAPI.list({ about: 'employee', record: r._id })).data.data }))} />
              </>
            )}
            empty={<Empty title={query ? 'Nobody found' : { missing: 'Nothing is missing', ending: 'Nothing runs out in the next 30 days', all: 'No employees yet' }[view]} />}
          />
        )}
      </Card>
    </>
  );
}
