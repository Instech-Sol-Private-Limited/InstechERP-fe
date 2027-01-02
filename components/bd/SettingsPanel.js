'use client';

import { useEffect, useState } from 'react';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { toLines } from '../../lib/delivery';
import { BD_TEAMS } from '../../lib/roles';
import { FieldGrid } from '../RecordForm';
import { Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person } from '../ui';

const LISTS = ['profiles', 'fiverrProfiles', 'gigs', 'niches'];
const DAYS = ['followUpDays', 'outreachDays', 'outreachTries'];

// Each tick is saved at once. The last one stays, because everybody works somewhere.
function Teams() {
  const { data, failed, busy, load, run } = useRecords(bdAPI.teams);
  if (failed) return <LoadError what="the teams" onRetry={load} />;
  if (!data) return null;
  const change = (p, team, on) => run(() => bdAPI.saveTeams(p._id, on ? [...p.teams, team] : p.teams.filter((t) => t !== team)), 'Saved');
  return (
    <Card title="Who works in which team" description="One person can be in several. They see the pages of their own teams" flush>
      <DataTable
        label="BD teams"
        rows={data.people}
        columns={[
          { label: 'Person', cell: (p) => <Person name={p.name} /> },
          ...BD_TEAMS.map(([id, name]) => ({ label: name, cell: (p) => <input type="checkbox" aria-label={`${p.name} in ${name}`} checked={p.teams.includes(id)} disabled={busy || p.role !== 'bd' || (p.teams.length === 1 && p.teams[0] === id)} onChange={(e) => change(p, id, e.target.checked)} /> })),
        ]}
        empty={<Empty title="No BD logins yet">They show up here once HR has given them a login.</Empty>}
      />
    </Card>
  );
}

export default function SettingsPanel() {
  const { data, failed, busy, load, run } = useRecords(bdAPI.settings);
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (data) setForm({ ...Object.fromEntries(LISTS.map((k) => [k, data[k].join('\n')])), ...Object.fromEntries(DAYS.map((k) => [k, data[k]])) });
  }, [data]);
  if (failed) return <LoadError what="the settings" onRetry={load} />;
  if (!form) return <PageLoading />;
  const save = (e) => {
    e.preventDefault();
    run(() => bdAPI.saveSettings({ ...form, ...Object.fromEntries(LISTS.map((k) => [k, toLines(form[k])])) }), 'Settings saved');
  };
  const number = { type: 'number', min: 1, step: 1, required: true };
  return (
    <>
      <PageHeader title="BD settings" description="The teams, and the choices in their lists" />
      <div className="max-w-3xl space-y-6">
        <Teams />
        <form onSubmit={save}>
          <Card>
            <FieldGrid form={form} set={(patch) => setForm((f) => ({ ...f, ...patch }))} fields={[
              { name: 'profiles', label: 'Upwork profiles', type: 'textarea', rows: 6, hint: 'One on each line. Only names, no logins' },
              { name: 'fiverrProfiles', label: 'Fiverr accounts', type: 'textarea', rows: 6, hint: 'One on each line. Only names, no logins' },
              { name: 'gigs', label: 'Fiverr gigs', type: 'textarea', rows: 6, hint: 'One on each line, in a few words' },
              { name: 'niches', label: 'Niches', type: 'textarea', rows: 6, hint: 'One on each line' },
              { ...number, name: 'followUpDays', label: 'Days until the next follow-up', max: 30, hint: 'For leads. People can choose another day' },
              { ...number, name: 'outreachDays', label: 'Days until the next try in outreach', max: 30, hint: 'For people who have not answered' },
              { ...number, name: 'outreachTries', label: 'Tries before letting go', max: 20, hint: 'The outreach form then suggests to close them' },
            ]} />
            <div className="mt-6 flex justify-end"><button disabled={busy} className="btn-primary">Save settings</button></div>
          </Card>
        </form>
      </div>
    </>
  );
}
