'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { SlidersHorizontal } from 'lucide-react';
import { leavesAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRecords } from '../../hooks/useRecords';
import { leaveLabel, plural } from '../../lib/people';
import { runsHr } from '../../lib/roles';
import RecordForm from '../RecordForm';
import { Card, DataTable, Empty, LoadError, Loading, Person, SearchInput } from '../ui';

const TYPES = ['annual', 'sick', 'casual'];

function AllowanceForm({ allowance, onClose, onSaved }) {
  return (
    <RecordForm
      title="Days of leave a year"
      description="The same for everybody, also in the year they join. Leave something empty to keep no balance for it"
      submitLabel="Save"
      initial={Object.fromEntries(TYPES.map((t) => [t, allowance[t] ?? '']))}
      onClose={onClose}
      onSave={async (form) => { await leavesAPI.saveAllowance(form); toast.success('Days of leave saved'); onSaved(); }}
      sections={[{ fields: TYPES.map((t) => ({ name: t, label: `${leaveLabel(t)} leave`, type: 'number', step: 1, max: 60, optional: true })) }]}
    />
  );
}

// What everybody has left this year. It is counted from the approved requests, so there is nothing to keep up to date.
export default function LeaveBalances() {
  const { user } = useAuth();
  const { data, failed, load } = useRecords(leavesAPI.balances);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the leave balances" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  const types = TYPES.filter((t) => data.allowance[t] !== null);
  const change = runsHr(user) && <button type="button" onClick={() => setEditing(true)} className={types.length ? 'btn-secondary' : 'btn-primary'}><SlidersHorizontal size={16} strokeWidth={1.5} /> {types.length ? 'Change the days' : 'Set the days'}</button>;
  const rows = data.rows.filter((r) => `${r.employeeName} ${r.department}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      {editing && <AllowanceForm allowance={data.allowance} onClose={() => setEditing(false)} onSaved={load} />}
      {!types.length ? (
        <Card flush><Empty title="No days of leave set yet" action={change}>Say how many days everybody gets a year. Employees then see what they have left, and so does whoever approves.</Empty></Card>
      ) : (
        <Card title={`Left in ${data.year}`} description={types.map((t) => `${leaveLabel(t)} ${plural(data.allowance[t], 'day')}`).join(', ')} action={change} flush>
          <div className="filters border-b border-line p-4"><SearchInput value={query} onChange={setQuery} placeholder="Search employees" className="sm:w-56" /></div>
          <DataTable
            label="Leave balances"
            rows={rows}
            columns={[
              { label: 'Employee', cell: (r) => <Person name={r.employeeName} detail={r.designation} /> },
              ...types.map((t) => ({
                label: leaveLabel(t),
                right: true,
                cell: (r) => {
                  const b = r.balance[t];
                  return <span><span className={`font-medium ${b.left < 0 ? 'text-bad' : 'text-ink'}`}>{b.left}</span><span className="block text-[13px] text-ink-3">{b.taken} taken{b.waiting > 0 && `, ${b.waiting} asked for`}</span></span>;
                },
              })),
            ]}
            empty={<Empty title={data.rows.length ? 'Nobody matches' : 'No employees yet'} />}
          />
        </Card>
      )}
    </>
  );
}
