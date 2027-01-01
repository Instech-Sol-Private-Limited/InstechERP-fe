'use client';

import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { dataAPI } from '../../lib/api';
import { choicesOf, howTo } from '../../lib/data';
import { errorText, plural } from '../../lib/people';
import { readSheet, saveBlob, xlsxBlob } from '../../lib/sheets';
import { Card, DataTable, PageHeader } from '../ui';
import { Field } from '../RecordForm';
import CheckResult from './CheckResult';

// One list, from a file: look first, then save, or send it for approval.
export default function ImportView({ set, direct, onExport, onAsked }) {
  const input = useRef(null);
  const [file, setFile] = useState(null); // { name, headers, rows }
  const [check, setCheck] = useState(null);
  const [done, setDone] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const columns = set.columns.filter((c) => !c.read);

  const emptyFile = async () => {
    const headers = columns.map((c) => c.label);
    saveBlob(await xlsxBlob([
      { name: set.label, headers, rows: [], choices: columns.map((c) => (c.kind === 'choice' ? choicesOf(c) : c.kind === 'yes' ? ['Yes', 'No'] : null)) },
      { name: 'How to fill it in', headers: ['Column', 'What to write', 'Needed'], rows: columns.map((c) => [c.label, howTo(c), c.required ? 'Yes' : '']) },
    ]), `${set.label} to fill in.xlsx`);
  };

  const choose = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setBusy(true);
    setCheck(null);
    setDone(null);
    try {
      const table = await readSheet(chosen);
      const { data } = await dataAPI.check({ set: set.key, ...table });
      setFile({ name: chosen.name, ...table });
      setCheck(data.data);
    } catch (err) {
      toast.error(err.response ? errorText(err, 'Could not check the file') : err.message);
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    setBusy(true);
    try {
      const { data } = await dataAPI.import({ set: set.key, fileName: file.name, note, headers: file.headers, rows: file.rows });
      setCheck(null);
      if (direct) setDone(data.data.result);
      else onAsked();
    } catch (err) {
      toast.error(errorText(err, 'The ERP did not answer. Choose the file again to see what was saved.'));
    } finally {
      setBusy(false);
    }
  };

  const useful = check ? check.added + check.changed : 0;
  const pick = (
    <>
      <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="sr-only" aria-label="File to bring in" onChange={choose} tabIndex={-1} />
      <button type="button" disabled={busy} onClick={() => input.current.click()} className={check || done ? 'btn-secondary' : 'btn-primary'}><Upload size={16} strokeWidth={1.5} /> {busy && !check ? 'Checking…' : check || done ? 'Choose another file' : 'Choose file'}</button>
    </>
  );
  return (
    <>
      <PageHeader title={`Import ${set.label}`} description={set.about || undefined} back={{ href: '/data', label: 'Import and export' }} actions={(check || done) && pick} />
      {done ? (
        <div className="space-y-5">
          <p className="rounded-lg bg-brand-tint px-4 py-3 font-medium text-brand" role="status">{done.added + done.changed ? 'The file is saved in the ERP.' : 'Nothing in this file was new.'}</p>
          <CheckResult result={done} done />
        </div>
      ) : check ? (
        <div className="space-y-5">
          <p className="text-ink-2">{file.name}: nothing is saved yet.</p>
          <CheckResult result={check} />
          <div className="flex flex-wrap items-end justify-end gap-4">
            {!direct && useful > 0 && <div className="min-w-0 flex-1 basis-72"><Field label="Note for whoever approves it" optional><input className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
            <button type="button" disabled={busy || !useful} onClick={send} className="btn-primary">{!useful ? 'Nothing to import' : busy ? 'One moment…' : direct ? `Import ${plural(useful, 'row')}` : `Send ${plural(useful, 'row')} for approval`}</button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Add new rows" description="Fill in an empty file"><button type="button" onClick={emptyFile} className="btn-secondary"><Download size={16} strokeWidth={1.5} /> Empty Excel file</button></Card>
            <Card title="Change what is there" description="Export it, change it, and bring it back"><button type="button" onClick={onExport} className="btn-secondary"><FileSpreadsheet size={16} strokeWidth={1.5} /> Export {set.label}</button></Card>
            <Card title="Bring the file in" description="Excel (.xlsx) or CSV, up to 5,000 rows">{pick}</Card>
          </div>
          <Card flush title="Columns" description="Leave out what you do not need. An empty cell changes nothing, and no row is ever deleted.">
            <DataTable
              label="Columns of the file"
              sortable={false}
              rows={columns}
              rowKey={(c) => c.label}
              columns={[
                { label: 'Column', cell: (c) => <span className="font-medium">{c.label}{c.required && <span className="font-normal text-ink-3"> (needed)</span>}</span> },
                { label: 'What to write', full: true, cell: (c) => <span className="block min-w-0 break-words">{howTo(c)}{c.only ? '. Only for new rows' : ''}</span> },
              ]}
            />
          </Card>
        </div>
      )}
    </>
  );
}
