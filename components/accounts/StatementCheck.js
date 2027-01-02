'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2, Upload } from 'lucide-react';
import { statementsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { RECORD_KINDS, readable } from '../../lib/accounts';
import { formatMoney } from '../../lib/currency';
import { plural, shortDate } from '../../lib/people';
import { readSheet } from '../../lib/sheets';
import { openStatement } from '../../lib/statements';
import { useConfirm } from '../Confirm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats, Tabs } from '../ui';
import { AccountTabs } from './AccountTabs';
import StatementRow from './StatementRow';
import StatementUpload from './StatementUpload';

const Name = ({ title, detail }) => <span className="block min-w-0"><span className="block break-words font-medium">{title}</span>{detail && <span className="block break-words text-[13px] text-ink-3">{detail}</span>}</span>;
const Day = ({ day }) => <span className="whitespace-nowrap">{shortDate(day)}</span>;

// The statement of the bank next to the ERP: what both have, and what only one of them has.
export default function StatementCheck({ id, onChanged }) {
  const confirm = useConfirm();
  const input = useRef(null);
  const { data, failed, busy, load, run } = useRecords(() => statementsAPI.get(id));
  const [file, setFile] = useState(null);
  const [line, setLine] = useState(null);
  const [view, setView] = useState('bank');
  if (failed) return <LoadError what="the statement" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { account: a, uploads, from, until } = data;
  const show = (n) => formatMoney(n, a.currency);
  const changed = () => { load(true); onChanged(); };
  const choose = async (e) => {
    const chosen = e.target.files[0];
    e.target.value = '';
    if (!chosen) return;
    try {
      setFile({ ...openStatement(await readSheet(chosen)), name: chosen.name });
    } catch (err) {
      toast.error(err.message);
    }
  };
  const upload = (
    <>
      <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="sr-only" aria-label="Statement of the bank" onChange={choose} tabIndex={-1} />
      <button type="button" onClick={() => input.current.click()} className="btn-primary"><Upload size={16} strokeWidth={1.5} /> Upload a statement</button>
    </>
  );
  const head = (
    <>
      {file && <StatementUpload account={a} file={file} onClose={() => setFile(null)} onDone={() => { setView('bank'); changed(); }} />}
      <PageHeader title={a.name} back={{ href: '/accounts?tab=bank', label: 'Bank and cash' }} description={from ? `Statements from ${shortDate(from)} to ${shortDate(until)}` : 'See whether the ERP has what the bank has'} actions={from && upload} />
    </>
  );
  if (!from) {
    return (
      <>
        {head}
        <div className="space-y-6">
          <AccountTabs account={a} view="statement" />
          <Card flush><Empty title="No statement yet" action={upload}>Save the statement of your bank as Excel or CSV and upload it. The ERP matches it with your payments, bills and transfers, and shows what is missing.</Empty></Card>
        </div>
      </>
    );
  }

  const { open, records, matched, matchedCount, aside, bank, book, off, rest, clear } = data;
  const only = records.filter((r) => r.inside);
  const same = off !== null && Math.abs(off) < 1;
  const undo = (row) => run(() => statementsAPI.undo(id, row._id), 'The row is open again');
  const remove = async (u) => {
    if (await confirm({ title: 'Take this statement away?', body: `${u.name || 'The statement'}, ${plural(u.added, 'row')}. Its matches are undone. Your payments and bills stay as they are.`, action: 'Take away' }) && (await run(() => statementsAPI.remove(id, u._id), 'Statement taken away'))) onChanged();
  };
  const amount = { label: 'Amount', right: true, cell: (r) => <span className={`whitespace-nowrap font-medium ${r.amount > 0 ? 'text-brand' : 'text-ink'}`}>{r.amount > 0 ? '+' : ''}{show(r.amount)}</span> };
  const date = { label: 'Date', cell: (r) => <Day day={r.day} /> };
  const text = { label: 'On the statement', cell: (r) => <Name title={r.text || 'No text'} /> };
  const undoButton = (r) => <button type="button" disabled={busy} onClick={() => undo(r)} className="btn-quiet btn-sm">Undo</button>;
  const maybe = ({ suggested, lost }) => (suggested.length ? (
    <Name title={suggested[0].title} detail={suggested.length > 1 ? `or ${plural(suggested.length - 1, 'other')}` : `${RECORD_KINDS[suggested[0].kind]}, ${shortDate(suggested[0].day)}`} />
  ) : lost ? 'The record was changed or deleted' : '—');
  return (
    <>
      {head}
      {line && <StatementRow line={line} check={data} onClose={() => setLine(null)} onDone={() => { setLine(null); changed(); }} />}
      <div className="space-y-6">
        <AccountTabs account={a} view="statement" />
        <Stats columns={3}>
          <Stat label={`At the bank on ${shortDate(until)}`} value={bank === null ? 'Not on the statement' : show(bank)} />
          <Stat label="In the ERP on that day" value={show(book)} />
          <Stat
            label="Difference"
            className="col-span-2 lg:col-span-1"
            value={off === null ? '—' : same ? <Badge tone="good" dot>None, both are the same</Badge> : show(off)}
            tone={off === null || same ? undefined : 'bad'}
            note={off === null || same ? undefined : Math.abs(rest) < 1 ? 'The open rows below explain it' : `${show(rest)} of it is not in the lists below. It may be from before ${shortDate(from)}`}
          />
        </Stats>
        {clear > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brand-tint px-4 py-3">
            <p className="text-brand">{plural(clear, 'row has', 'rows have')} one clear record in the ERP.</p>
            <button type="button" disabled={busy} onClick={() => run(() => statementsAPI.matchClear(id), 'Matched')} className="btn-primary btn-sm">Match {clear === 1 ? 'it' : 'them'}</button>
          </div>
        )}
        <Tabs value={view} onChange={setView} label="Statement" items={[['bank', 'Only at the bank', open.length], ['erp', 'Only in the ERP', only.length], ['matched', 'Matched', matchedCount], ...(aside.length ? [['aside', 'Set aside', aside.length]] : []), ['uploads', 'Uploads', uploads.length]]} />
        <Card flush>
          {view === 'bank' && (
            <DataTable
              label="Only at the bank"
              rows={open}
              onOpen={setLine}
              columns={[text, date, { label: 'May be', cell: maybe }, amount]}
              actions={(r) => <button type="button" onClick={() => setLine(r)} className="btn-secondary btn-sm">{r.suggested.length ? 'Check' : 'Record'}</button>}
              empty={<Empty title="Nothing open">Every row of the statement is matched or set aside.</Empty>}
            />
          )}
          {view === 'erp' && (
            <DataTable
              label="Only in the ERP"
              rows={only}
              rowKey={(r) => r.key}
              columns={[{ label: 'In the ERP', cell: (r) => <Name title={r.title} detail={[RECORD_KINDS[r.kind], readable(r.detail)].filter(Boolean).join(', ')} /> }, date, amount]}
              empty={<Empty title="Nothing missing at the bank">Everything the ERP has in these days is on the statement too.</Empty>}
            />
          )}
          {view === 'matched' && (
            <>
              <DataTable
                label="Matched"
                rows={matched}
                columns={[text, { label: 'In the ERP', cell: (r) => <Name title={r.records[0].title} detail={r.records.length > 1 ? `and ${plural(r.records.length - 1, 'other')}` : `${RECORD_KINDS[r.records[0].kind]}, ${shortDate(r.records[0].day)}`} /> }, date, { label: 'By', wide: true, cell: (r) => (r.byErp ? 'The ERP' : 'Accounts') }, amount]}
                actions={undoButton}
                empty={<Empty title="No matches yet">Rows with one clear record are matched when you upload a statement.</Empty>}
              />
              {matchedCount > matched.length && <p className="border-t border-line px-5 py-3 text-center text-[13px] text-ink-3">The latest {matched.length} of {matchedCount}</p>}
            </>
          )}
          {view === 'aside' && <DataTable label="Set aside" rows={aside} columns={[text, { label: 'Why', full: true, cell: (r) => <span className="break-words">{r.aside}</span> }, date, amount]} actions={undoButton} empty={<Empty title="Nothing set aside" />} />}
          {view === 'uploads' && (
            <DataTable
              label="Uploads"
              rows={uploads}
              sortable={false}
              columns={[{ label: 'File', cell: (u) => <Name title={u.name || 'Statement'} detail={[u.by, shortDate(u.at)].filter(Boolean).join(', ')} /> }, { label: 'Days', cell: (u) => <span>{shortDate(u.from)} to {shortDate(u.until)}</span> }, { label: 'New rows', right: true, cell: (u) => u.added }]}
              actions={(u) => (u === uploads[0] ? <IconButton icon={Trash2} label={`Take ${u.name || 'this statement'} away`} disabled={busy} onClick={() => remove(u)} /> : null)}
            />
          )}
        </Card>
        {view === 'erp' && only.length > 0 && <p className="text-ink-3">A cheque or transfer can take some days to reach the bank. What never arrives there is a mistake, or went through another account.</p>}
      </div>
    </>
  );
}
