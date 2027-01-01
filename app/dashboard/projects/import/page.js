'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileJson } from 'lucide-react';
import toast from 'react-hot-toast';
import { deliveryAPI, projectsAPI } from '../../../../lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { canManageProjects } from '../../../../lib/roles';
import { errorText, localToday, shortDate } from '../../../../lib/people';
import { PLATFORMS, labelOf } from '../../../../lib/projects';
import { Badge, Card, DataTable, Empty, PageHeader } from '../../../../components/ui';

const FORMAT = 'instech-projects';
const listOf = (value) => (Array.isArray(value) ? value : []);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

// What a project that is here already still gets from the file.
const fillsIn = ({ brief, milestones, tasks }) => [brief && 'the brief', milestones > 0 && plural(milestones, 'milestone'), tasks > 0 && plural(tasks, 'task')].filter(Boolean).join(', ');

// Work whose last date was more than a month ago is probably finished. The person decides.
function looksFinished({ deadline, steps }) {
  const dates = [deadline, ...listOf(steps).map((s) => s?.due)].filter(Boolean);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  return dates.length > 0 && dates.every((d) => d < monthAgo);
}

export default function ImportProjectsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const input = useRef(null);
  const [managers, setManagers] = useState([]);
  const [file, setFile] = useState('');
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const allowed = canManageProjects(user);

  useEffect(() => {
    if (user && !allowed) router.replace('/dashboard/projects');
  }, [user, allowed, router]);
  useEffect(() => {
    projectsAPI.projectManagers().then((res) => setManagers(res.data.data || [])).catch(() => setManagers([]));
  }, []);

  const read = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setBusy(true);
    setResult(null);
    setRows([]);
    try {
      let content;
      try {
        content = JSON.parse(await chosen.text());
      } catch {
        content = null;
      }
      if (content?.format !== FORMAT || !Array.isArray(content.projects)) throw new Error('This is not a project import file.');
      const { data } = await deliveryAPI.checkImport(content.projects);
      const only = managers.length === 1 ? managers[0]._id : '';
      setRows(content.projects.map((entry, i) => ({ id: i, entry, ...data.data[i], chosen: (!data.data[i].exists || !!data.data[i].adds) && !data.data[i].problem, finished: data.data[i].exists ? !!data.data[i].finished : !!entry && looksFinished(entry), manager: only })));
      setFile(chosen.name);
    } catch (err) {
      setFile('');
      toast.error(err.response ? errorText(err, 'Could not check the file') : err.message);
    } finally {
      setBusy(false);
    }
  };

  const change = (id, patch) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.chosen);
  const unmanaged = chosen.filter((r) => !r.finished && !r.manager && (!r.exists || r.adds.manager)).length;

  const save = async () => {
    setBusy(true);
    try {
      const { data } = await deliveryAPI.importProjects(chosen.map((r) => ({ ...r.entry, finished: r.finished, manager: r.manager || null })));
      setResult({ updated: [], ...data.data });
      setRows([]);
    } catch (err) {
      toast.error(errorText(err, 'Could not import the projects'));
    } finally {
      setBusy(false);
    }
  };

  if (!allowed) return null;
  const pickFile = (
    <>
      <input ref={input} type="file" accept=".json,application/json" className="sr-only" aria-label="Project file" onChange={read} tabIndex={-1} />
      <button type="button" disabled={busy} onClick={() => input.current.click()} className={rows.length || result ? 'btn-secondary' : 'btn-primary'}><FileJson size={16} strokeWidth={1.5} /> {busy && !rows.length ? 'Checking…' : rows.length || result ? 'Choose another file' : 'Choose file'}</button>
    </>
  );
  const picker = (r) => (
    <select aria-label={`Project manager for ${r.entry.name}`} className="input min-w-[10rem]" value={r.manager} disabled={!r.chosen} onChange={(e) => change(r.id, { manager: e.target.value })}>
      <option value="">Nobody yet</option>
      {managers.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
    </select>
  );

  return (
    <>
      <PageHeader title="Import projects" description="Bring projects in from a prepared file. You see everything before it is saved." back={{ href: '/dashboard/projects', label: 'Projects' }} actions={(rows.length > 0 || result) && pickFile} />
      {result && (
        <Card title={result.added.length || result.updated.length ? [result.added.length > 0 && `${plural(result.added.length, 'project')} added`, result.updated.length > 0 && `${plural(result.updated.length, 'project')} filled in`].filter(Boolean).join(', ') : 'Nothing was added'} description={result.skipped.length ? `Already complete, so left alone: ${result.skipped.join(', ')}` : result.added.length ? 'New projects have no price yet. Open each one to fill in what the client pays.' : undefined}>
          <ul className="space-y-2">
            {[...result.added, ...result.updated].map((p) => <li key={p._id}><Link href={`/dashboard/projects/${p._id}`} className="link">{p.name}</Link></li>)}
          </ul>
        </Card>
      )}
      {!result && !rows.length && <Card><Empty title="Choose the project file" action={pickFile}>It holds each project with its brief, dates and tasks. Files with passwords in them are refused.</Empty></Card>}
      {rows.length > 0 && (
        <div className="space-y-6">
          <Card
            flush
            title={file}
            description="Projects that are already here only get what they do not have yet. Finished projects are kept as a record and do not count in the KPIs. Open work with a past date counts as late."
            action={managers.length > 1 && (
              <select aria-label="Project manager for all" className="input" value="" onChange={(e) => setRows((all) => all.map((r) => ({ ...r, manager: e.target.value })))}>
                <option value="" disabled>Same manager for all</option>
                {managers.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
            )}
          >
            <DataTable
              label="Projects in the file"
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { label: 'Project', cell: (r) => (
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={r.chosen} disabled={(r.exists && !r.adds) || !!r.problem} onChange={(e) => change(r.id, { chosen: e.target.checked })} />
                    <span className="min-w-0 break-words text-left"><span className="block font-medium">{r.entry?.name || 'No name'}</span><span className="block text-[13px] text-ink-3">{r.entry?.clientName || 'No client'}, {labelOf(PLATFORMS, r.entry?.platform)}</span>{r.problem && <span className="block text-[13px] text-bad">{r.problem}</span>}</span>
                  </label>
                ) },
                { label: 'Dates', cell: (r) => {
                  const { startDate, deadline } = r.entry || {};
                  const early = startDate && listOf(r.entry?.steps).some((s) => s?.due && s.due < startDate);
                  return <span className="block"><span className={`block whitespace-nowrap ${deadline && deadline < localToday() && !r.finished ? 'text-bad' : ''}`}>{deadline ? `Due ${shortDate(deadline)}` : 'No deadline'}</span>{early && <span className="block text-[13px] text-bad">A step is due before the start</span>}</span>;
                } },
                { label: 'Work', cell: (r) => plural(listOf(r.entry?.steps).reduce((n, s) => n + listOf(s?.tasks).length, 0), 'task') },
                { label: 'Status', cell: (r) => (r.exists ? <span className="block"><Badge>Already here</Badge>{r.adds && <span className="mt-1 block text-[13px] text-ink-3">{`Adds ${fillsIn(r.adds)}`}</span>}</span> : r.problem ? <Badge tone="bad">Not possible</Badge> : (
                  <select aria-label={`Status of ${r.entry.name}`} className="input min-w-[8rem]" value={r.finished ? 'finished' : 'active'} disabled={!r.chosen} onChange={(e) => change(r.id, { finished: e.target.value === 'finished' })}>
                    <option value="active">Active</option>
                    <option value="finished">Finished</option>
                  </select>
                )) },
                { label: 'Project manager', cell: (r) => (r.problem || (r.exists && !r.adds?.manager) ? '—' : picker(r)) },
              ]}
            />
          </Card>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {unmanaged > 0 && <p className="text-ink-3">{unmanaged === 1 ? '1 active project has' : `${unmanaged} active projects have`} no manager yet.</p>}
            <button type="button" disabled={busy || !chosen.length} onClick={save} className="btn-primary">{busy ? 'Importing…' : `Import ${plural(chosen.length, 'project')}`}</button>
          </div>
        </div>
      )}
    </>
  );
}
