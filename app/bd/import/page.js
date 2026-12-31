'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { FileJson } from 'lucide-react';
import toast from 'react-hot-toast';
import { bdAPI } from '../../../lib/api';
import { formatMoney } from '../../../lib/currency';
import { errorText, plural } from '../../../lib/people';
import { Badge, Card, DataTable, Empty, PageHeader, Stat, Stats } from '../../../components/ui';

const firstWord = (name) => name.toLowerCase().split(/\s+/)[0];

// The old sheets come in as one prepared file. Everything is shown before it is saved, and nothing is added twice.
export default function ImportBdPage() {
  const input = useRef(null);
  const [file, setFile] = useState(null); // { name, content, ...what the server found }
  const [people, setPeople] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const read = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setBusy(true);
    setResult(null);
    setFile(null);
    try {
      const content = await chosen.text().then(JSON.parse).catch(() => null);
      if (content?.format !== 'instech-bd') throw new Error('This is not a BD import file.');
      const { data } = await bdAPI.checkImport(content);
      const found = data.data;
      const guess = (name) => found.people.find((p) => p.name.toLowerCase() === name.toLowerCase()) || (found.people.filter((p) => firstWord(p.name) === firstWord(name)).length === 1 && found.people.find((p) => firstWord(p.name) === firstWord(name)));
      setPeople(Object.fromEntries(found.names.map((n) => [n, guess(n)?._id || ''])));
      setFile({ name: chosen.name, content, ...found });
    } catch (err) {
      toast.error(err.response ? errorText(err, 'Could not check the file') : err.message);
    }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true);
    try {
      const { data } = await bdAPI.import(file.content, people);
      setResult(data.data);
      setFile(null);
    } catch (err) {
      toast.error(errorText(err, 'Could not import the file'));
    }
    setBusy(false);
  };

  const pickFile = (
    <>
      <input ref={input} type="file" accept=".json,application/json" className="sr-only" aria-label="BD file" onChange={read} tabIndex={-1} />
      <button type="button" disabled={busy} onClick={() => input.current.click()} className={file || result ? 'btn-secondary' : 'btn-primary'}><FileJson size={16} strokeWidth={1.5} /> {busy && !file ? 'Checking…' : file || result ? 'Choose another file' : 'Choose file'}</button>
    </>
  );
  const fresh = file && file.fresh.proposals + file.fresh.leads + file.fresh.money;
  return (
    <>
      <PageHeader title="Import the BD sheets" description="You see everything before it is saved. What is already here is left alone" back={{ href: '/bd?tab=today', label: 'Business development' }} actions={(file || result) && pickFile} />
      {!file && !result && <Card><Empty title="Choose the BD file" action={pickFile}>It holds the daily log, the leads, the client payments, connects and withdrawals.</Empty></Card>}
      {result && (
        <Card title="Imported">
          <ul className="space-y-1 text-ink-2">
            <li>{plural(result.proposals, 'proposal')}, {plural(result.leads, 'lead')} and {plural(result.money, 'line')} of connects and withdrawals</li>
            <li>{plural(result.payments, 'client payment')} added as income</li>
            {result.projectsAdded.length > 0 && <li>New projects: {result.projectsAdded.join(', ')}</li>}
            {result.projectsFilled.length > 0 && <li>Price or BD filled in: {result.projectsFilled.join(', ')}</li>}
          </ul>
          <Link href="/bd?tab=month" className="btn-primary mt-5">See the month</Link>
        </Card>
      )}
      {file && (
        <div className="space-y-6">
          <Stats columns={3}>
            <Stat label="Proposals" value={file.fresh.proposals} note={`of ${file.total.proposals} in the file are new`} />
            <Stat label="Leads" value={file.fresh.leads} note={`of ${file.total.leads} in the file are new`} />
            <Stat label="Connects and withdrawals" value={file.fresh.money} note={`of ${file.total.money} in the file are new`} />
          </Stats>
          <Card title="Who is who" description="Match each name with a login, so people see their own work and incentives. Without a login the name stays as text">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {file.names.map((n) => (
                <label key={n} className="block"><span className="mb-1.5 block text-[13px] text-ink-2">{n}</span>
                  <select className="input" value={people[n]} onChange={(e) => setPeople((p) => ({ ...p, [n]: e.target.value }))}><option value="">No login</option>{file.people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>
                </label>
              ))}
            </div>
          </Card>
          <Card title="Projects" description="Only what is empty is filled in" flush>
            <DataTable
              label="Projects in the file"
              rows={file.projects}
              rowKey={(p) => p.name}
              columns={[
                { label: 'Project', cell: (p) => <span><span className="font-medium">{p.name}</span><span className="block text-[13px] text-ink-3">{p.clientName}</span></span> },
                { label: 'In the ERP', cell: (p) => (p.found ? <span>{p.found}</span> : <Badge tone="info">Will be added</Badge>) },
                { label: 'Payments', cell: (p) => (p.stagesHere ? 'Already here' : p.paymentsHere ? 'Income already here, only open ones are added' : plural(p.stages, 'payment')) },
                { label: 'Received', right: true, cell: (p) => formatMoney(p.received, p.currency) },
                { label: 'Worth', right: true, cell: (p) => formatMoney(p.value, p.currency) },
              ]}
            />
          </Card>
          <div className="flex justify-end"><button type="button" disabled={busy || !fresh} onClick={save} className="btn-primary">{busy ? 'Importing…' : fresh ? 'Import' : 'Everything is already here'}</button></div>
        </div>
      )}
    </>
  );
}
