'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import { dataAPI } from '../../lib/api';
import { errorText, formatMoment, plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import SidePanel from '../SidePanel';
import { Badge, LoadError, Loading } from '../ui';
import CheckResult from './CheckResult';
import { downloadRequest } from './ExportPanel';

const over = (r) => r.status === 'approved' && new Date(r.until) < new Date();
export const canDownload = (r) => r.kind === 'export' && r.status === 'approved' && !over(r);
export function RequestBadge({ request: r }) {
  const [tone, label] = r.status === 'approved' ? (over(r) ? ['plain', r.downloads ? 'Downloaded' : 'Expired'] : ['good', r.downloads ? 'Downloaded' : 'Ready']) : { waiting: ['warn', 'Waiting'], saving: ['warn', 'Being saved'], done: ['good', 'Imported'], rejected: ['bad', 'Not approved'], cancelled: ['plain', 'Taken back'] }[r.status];
  return <Badge tone={tone} dot>{label}</Badge>;
}
export const requestTitle = (r) => `${r.kind === 'export' ? 'Export' : 'Import'} of ${r.label}`;

// The first rows, so it is clear what would leave the ERP.
function FirstRows({ table, count }) {
  return (
    <div>
      <p className="mb-2 text-[13px] text-ink-3">{count > table.rows.length ? `The first ${table.rows.length} of ${count} rows` : plural(count, 'row')}</p>
      <div className="max-h-[50vh] overflow-auto rounded-lg border border-line">
        <table className="text-left text-[13px]">
          <thead><tr>{table.headers.map((h, i) => <th key={`${h} ${i}`} scope="col" className="sticky top-0 whitespace-nowrap border-b border-line bg-canvas px-3 py-2 font-medium text-ink-3">{h}</th>)}</tr></thead>
          <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, at) => <td key={at} className="max-w-[16rem] truncate whitespace-nowrap px-3 py-2">{String(c ?? '')}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// One request: the answer for whoever decides, the download for whoever asked.
export default function RequestPanel({ request: r, decides, mine, run, onClose }) {
  const confirm = useConfirm();
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const answers = decides && ['waiting', 'saving'].includes(r.status);
  const load = () => {
    setFailed('');
    dataAPI.preview(r._id).then((res) => setView(res.data.data)).catch((err) => setFailed(errorText(err, 'Could not load what is in it.')));
  };
  useEffect(() => {
    if (answers) load();
  }, [r._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (leave, call, message) => async () => {
    setBusy(true);
    const ok = await run(call, message);
    setBusy(false);
    if (ok) leave();
  };
  const refuse = (leave) => async () => {
    const comment = await confirm({ title: `Say no to this ${r.kind}?`, action: 'Say no', input: { label: 'Reason (they see this)', required: true } });
    if (comment) await act(leave, () => dataAPI.decide(r._id, { decision: 'rejected', comment }), 'Answered')();
  };
  const download = (kind) => async () => {
    setBusy(true);
    try { await downloadRequest(r, kind); } catch (err) { toast.error(errorText(err, 'Could not download it. Please try again.')); }
    setBusy(false);
  };
  const facts = [
    ['Asked by', r.by?.name], ['Asked on', formatMoment(r.createdAt)], [r.kind === 'import' ? 'File' : 'Rows', r.kind === 'import' ? r.fileName : r.count],
    ['Days', (r.from || r.to) && [r.from && `from ${shortDate(r.from)}`, r.to && `until ${shortDate(r.to)}`].filter(Boolean).join(' ')], ['For', r.note],
    ['Answered by', r.answeredBy && `${r.answeredBy}, ${formatMoment(r.answeredAt)}`], ['Answer', r.comment], ['Can be downloaded until', canDownload(r) && formatMoment(r.until)], ['Downloads', r.downloads || ''],
  ].filter(([, value]) => value);
  const footer = (leave) => (answers ? (
    <>
      <button type="button" disabled={busy} onClick={refuse(leave)} className="btn-secondary">Say no</button>
      <button type="button" disabled={busy || !view} onClick={act(leave, () => dataAPI.decide(r._id, { decision: 'approved' }), r.kind === 'import' ? 'Approved and saved' : 'Approved')} className="btn-primary">{busy ? 'One moment…' : r.kind === 'import' ? 'Approve and save' : 'Approve'}</button>
    </>
  ) : mine && canDownload(r) ? (
    <>
      <button type="button" disabled={busy} onClick={download('csv')} className="btn-secondary">CSV</button>
      <button type="button" disabled={busy} onClick={download('xlsx')} className="btn-primary"><FileSpreadsheet size={16} strokeWidth={1.5} /> Download Excel</button>
    </>
  ) : mine && r.status === 'waiting' ? <button type="button" disabled={busy} onClick={act(leave, () => dataAPI.takeBack(r._id), 'Taken back')} className="btn-secondary">Take back</button> : null);
  const hasFooter = answers || (mine && (canDownload(r) || r.status === 'waiting'));
  return (
    <SidePanel title={requestTitle(r)} onClose={onClose} footer={hasFooter && footer}>
      <div className="space-y-5">
        <RequestBadge request={r} />
        <dl className="space-y-3">{facts.map(([label, value]) => <div key={label} className="grid grid-cols-[130px_minmax(0,1fr)] gap-3"><dt className="text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
        {r.result && <CheckResult result={r.result} done compact />}
        {answers && (failed ? (failed.startsWith('Could not') ? <LoadError what="this request" onRetry={load} /> : <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">{failed}</p>) : !view ? <Loading /> : view.check ? <CheckResult result={view.check} compact /> : view.table && <FirstRows table={view.table} count={view.count ?? r.count} />)}
      </div>
    </SidePanel>
  );
}
