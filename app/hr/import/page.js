'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, FileJson } from 'lucide-react';
import toast from 'react-hot-toast';
import { designationsAPI, employeesAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useMoney } from '../../../hooks/useMoney';
import { hasFullAccess } from '../../../lib/roles';
import { EMPLOYMENT_TYPES } from '../../../lib/hr';
import { ROLE_LABELS } from '../../../lib/nav';
import { errorText, shortDate } from '../../../lib/people';
import { AddressInput, KINDS, partOf, useCompanyEmail, wantedEmail } from '../../../components/hr/CompanyEmail';
import SendAccess from '../../../components/hr/SendAccess';
import { noLoginText, signInText } from '../../../components/hr/SignInDetails';
import { Badge, Card, DataTable, Empty, PageHeader } from '../../../components/ui';

const FORMAT = 'instech-employees';
const FACTS = ['employeeName', 'dateOfJoining', 'cnic', 'basicSalary', 'bankName', 'bankAccountNumber', 'bankAccountTitle', 'contactNumber', 'employmentType'];
const keyOf = (text) => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
const digits = (text) => String(text || '').replace(/\D/g, '');
const count = (n) => `${n} ${n === 1 ? 'employee' : 'employees'}`;
// The same CNIC, or the same name when one of the two has no CNIC.
const samePerson = (a, b) => (digits(a.cnic) && digits(b.cnic) ? digits(a.cnic) === digits(b.cnic) : keyOf(a.employeeName) === keyOf(b.employeeName));

function problemWith(entry) {
  if (!entry || !keyOf(entry.employeeName)) return 'There is no name.';
  if (entry.dateOfJoining && Number.isNaN(Date.parse(entry.dateOfJoining))) return 'The joining date is not a date.';
  if (!(Number(entry.basicSalary || 0) >= 0)) return 'The salary is not a number.';
  return null;
}

export default function ImportEmployeesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const input = useRef(null);
  const setup = useCompanyEmail(user);
  const money = useMoney();
  const [designations, setDesignations] = useState([]);
  const [file, setFile] = useState('');
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);
  const allowed = hasFullAccess(user);

  useEffect(() => {
    if (user && !allowed) router.replace('/dashboard');
  }, [user, allowed, router]);

  const read = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setBusy(true);
    setResults(null);
    setRows([]);
    try {
      const content = await chosen.text().then(JSON.parse).catch(() => null);
      if (content?.format !== FORMAT || !Array.isArray(content.employees)) throw new Error('This is not an employee import file.');
      const [jobs, people] = (await Promise.all([designationsAPI.list(), employeesAPI.list()])).map((res) => res.data.data);
      const open = jobs.filter((d) => d.active);
      setDesignations(open);
      setRows(content.employees.map((entry, id) => {
        const problem = problemWith(entry);
        const exists = !problem && [...people, ...content.employees.slice(0, id).filter((other) => !problemWith(other))].some((p) => samePerson(p, entry));
        return { id, entry, problem, exists, chosen: !problem && !exists, designationRef: open.find((d) => keyOf(d.name) === keyOf(entry?.designation))?._id || '', emailKind: 'none' };
      }));
      setFile(chosen.name);
    } catch (err) {
      toast.error(err.response ? errorText(err, 'Could not check the file') : err.message);
    } finally {
      setBusy(false);
    }
  };

  const change = (id, patch) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.chosen);
  const unfinished = chosen.filter((r) => !r.designationRef || (r.emailKind !== 'none' && !partOf(r, setup, r.entry.employeeName))).length;

  // One after the other, so that one who can't be added does not stop the rest.
  const save = async () => {
    setBusy(true);
    const done = [];
    for (const r of chosen) {
      const name = r.entry.employeeName.trim();
      const facts = Object.fromEntries(FACTS.filter((k) => r.entry[k] !== undefined).map((k) => [k, r.entry[k]]));
      const { department } = designations.find((d) => d._id === r.designationRef);
      try {
        const { data } = await employeesAPI.create({ ...facts, designationRef: r.designationRef, department, wantedEmail: wantedEmail(r, setup, name) });
        done.push({ id: r.id, name, login: data.data.login, companyEmail: data.data.companyEmail });
      } catch (err) {
        done.push({ id: r.id, name, error: errorText(err, 'The ERP did not answer. Look under Employees before you try again') });
      }
    }
    setResults(done);
    setRows([]);
    setBusy(false);
  };
  const copy = (list) => navigator.clipboard.writeText(list.map((r) => `${r.name}\n${signInText(r.login)}`).join('\n\n')).then(() => toast.success('Copied'), () => toast.error('Could not copy. Select the text instead'));

  if (!allowed) return null;
  const pickFile = (
    <>
      <input ref={input} type="file" accept=".json,application/json" className="sr-only" aria-label="Employee file" onChange={read} tabIndex={-1} />
      <button type="button" disabled={busy} onClick={() => input.current.click()} className={rows.length || results ? 'btn-secondary' : 'btn-primary'}><FileJson size={16} strokeWidth={1.5} /> {busy && !rows.length ? 'Checking…' : rows.length || results ? 'Choose another file' : 'Choose file'}</button>
    </>
  );
  const kinds = KINDS.filter(([id]) => id !== 'new' || setup.domain);
  const ready = (results || []).filter((r) => r.login?.state === 'ready');
  const added = (results || []).filter((r) => !r.error).length;

  return (
    <>
      <PageHeader title="Import employees" description="Bring people in from a prepared file. You see everything before it is saved." back={{ href: '/hr?tab=employees', label: 'Employees' }} actions={(rows.length > 0 || results) && pickFile} />
      {results && (
        <Card
          flush
          title={added ? `${count(added)} added` : 'Nobody was added'}
          description={ready.length ? 'Email the sign-in details to each person, or copy them. The one-time passwords are only shown now.' : undefined}
          action={ready.length > 1 && <button type="button" className="btn-secondary" onClick={() => copy(ready)}><Copy size={16} strokeWidth={1.5} /> Copy all</button>}
        >
          <DataTable
            label="What was added"
            rows={results}
            rowKey={(r) => r.id}
            columns={[
              { label: 'Employee', cell: (r) => <span className="font-medium">{r.name}</span> },
              { label: 'Result', cell: (r) => (r.error ? <Badge tone="bad">Not added</Badge> : <Badge tone="good">Added</Badge>) },
              { label: 'Sign-in', cell: (r) => (r.login?.state === 'ready'
                ? <div className="break-all">{r.login.email}<span className="block font-mono font-medium">{r.login.password}</span><button type="button" className="link" onClick={() => copy([r])}>Copy</button><div className="mt-2 min-w-[16rem]"><SendAccess short employee={r.login.employee} name={r.name} password={r.login.password} /></div></div>
                : <span className={`block max-w-md text-[13px] ${r.error ? 'text-bad' : 'text-ink-2'}`}>{r.error || (r.login?.state === 'no_email' ? 'No login yet. Add their company email from their profile.' : noLoginText(r.login, r.companyEmail))}</span>) },
            ]}
          />
        </Card>
      )}
      {!results && !rows.length && <Card><Empty title="Choose the employee file" action={pickFile}>It holds each person with their job, joining date, salary and bank details. Do you have an Excel file? <Link href="/data?import=employees" className="link">Import it here</Link>.</Empty></Card>}
      {rows.length > 0 && (
        <div className="space-y-6">
          <Card flush title={file} description="Check the designation: it decides what each person can open. Those without a company email are added without a login, which you can give them later from their profile.">
            <DataTable
              label="Employees in the file"
              sortable={false}
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { label: 'Employee', cell: (r) => (
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={r.chosen} disabled={busy || r.exists || !!r.problem} onChange={(e) => change(r.id, { chosen: e.target.checked })} />
                    <span className="min-w-0 break-words text-left"><span className="block font-medium">{r.entry?.employeeName || 'No name'}</span><span className="block text-[13px] text-ink-3">{r.entry?.dateOfJoining && !r.problem ? `Joined ${shortDate(r.entry.dateOfJoining)}` : 'No joining date'}</span><span className="block whitespace-nowrap text-[13px] text-ink-3">{r.entry?.cnic ? `CNIC ${r.entry.cnic}` : 'No CNIC'}</span>{r.problem && <span className="block text-[13px] text-bad">{r.problem}</span>}</span>
                  </label>
                ) },
                { label: 'Designation', cell: (r) => (r.exists ? <Badge>Already here</Badge> : r.problem ? <Badge tone="bad">Not possible</Badge> : (
                  <span className="block min-w-[13rem] space-y-1">
                    <select aria-label={`Designation of ${r.entry.employeeName}`} className="input" value={r.designationRef} disabled={busy || !r.chosen} onChange={(e) => change(r.id, { designationRef: e.target.value })}>
                      <option value="">Choose</option>
                      {designations.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                    </select>
                    <span className="block text-[13px] text-ink-3">{[r.entry.title && `In the sheet: ${r.entry.title}`, (EMPLOYMENT_TYPES.find(([id]) => id === r.entry.employmentType) || EMPLOYMENT_TYPES[0])[1], ROLE_LABELS[designations.find((d) => d._id === r.designationRef)?.role] && `signs in as ${ROLE_LABELS[designations.find((d) => d._id === r.designationRef).role]}`].filter(Boolean).join(', ')}</span>
                  </span>
                )) },
                { label: 'Salary and bank', cell: (r) => <span className="block"><span className="block font-medium">{money.show(Number(r.entry?.basicSalary) || 0, 'PKR')}</span><span className="block break-all text-[13px] text-ink-3">{r.entry?.bankAccountNumber ? `${r.entry.bankName || 'Bank'}, ${r.entry.bankAccountNumber}` : 'No bank account'}</span>{r.entry?.check && <span className="block text-[13px] text-warn">{r.entry.check}</span>}</span> },
                setup.companyDomain && { label: 'Company email', cell: (r) => (r.exists || r.problem ? '—' : (
                  <span className="block min-w-[15rem] space-y-2">
                    <select aria-label={`Company email for ${r.entry.employeeName}`} className="input" value={r.emailKind} disabled={busy || !r.chosen} onChange={(e) => change(r.id, { emailKind: e.target.value, localPart: undefined })}>
                      {kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                    {r.emailKind !== 'none' && <AddressInput aria-label={`Address for ${r.entry.employeeName}`} disabled={busy || !r.chosen} domain={setup.companyDomain} value={partOf(r, setup, r.entry.employeeName)} onChange={(localPart) => change(r.id, { localPart })} />}
                  </span>
                )) },
              ].filter(Boolean)}
            />
          </Card>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {unfinished > 0 && <p className="text-ink-3">{count(unfinished)} still without a designation or email address.</p>}
            <button type="button" disabled={busy || !chosen.length || unfinished > 0} onClick={save} className="btn-primary">{busy ? 'Adding…' : `Add ${count(chosen.length)}`}</button>
          </div>
        </div>
      )}
    </>
  );
}
