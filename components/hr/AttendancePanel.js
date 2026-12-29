'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { attendanceAPI, employeesAPI } from '../../lib/api';
import { ATTENDANCE_STATUSES, errorText, formatDay, formatTime, localToday } from '../../lib/people';
import { Card, DataTable, Empty, LoadError, Loading, PageHeader, Person, SearchInput, Tabs } from '../ui';
import { useAuth } from '../../contexts/AuthContext';
import { runsHr } from '../../lib/roles';
import MonthlySummary from './MonthlySummary';
import OfficeLocation from './OfficeLocation';

function Day() {
  const [date, setDate] = useState(localToday());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(null);

  const wanted = useRef();
  const load = useCallback(async () => {
    if (!date) return;
    wanted.current = date;
    setFailed(false);
    try {
      const [e, d] = await Promise.all([employeesAPI.list({ status: 'active' }), attendanceAPI.list({ date })]);
      if (wanted.current !== date) return;
      setData({ date, employees: e.data.data, day: Object.fromEntries(d.data.data.filter((r) => r.employee).map((r) => [r.employee._id, r])) });
    } catch {
      setFailed(true);
    }
  }, [date]);
  useEffect(() => {
    load();
  }, [load]);

  const mark = async (employee, status) => {
    setSaving(employee);
    try {
      await attendanceAPI.mark({ employee, date, status });
      await load();
    } catch (err) {
      toast.error(errorText(err, 'Could not save attendance'));
    } finally {
      setSaving(null);
    }
  };
  if (failed) return <LoadError what="attendance" onRetry={load} />;
  const stale = data?.date !== date;
  const rows = (data?.employees || []).filter((e) => `${e.employeeName} ${e.department}`.toLowerCase().includes(query.trim().toLowerCase()));
  const marked = (data?.employees || []).filter((e) => data.day[e._id]).length;

  return (
    <Card flush>
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <input type="date" aria-label="Day" max={localToday()} value={date} onChange={(e) => setDate(e.target.value)} className="input w-44" />
        <SearchInput value={query} onChange={setQuery} placeholder="Search employees" />
        {data && !stale && <p className="text-ink-3 sm:ml-auto">{marked} of {data.employees.length} marked for {formatDay(date)}</p>}
      </div>
      {!data ? (
        <Loading />
      ) : (
        <DataTable
          label={`Attendance for ${formatDay(date)}`}
          rows={rows}
          columns={[
            { label: 'Employee', cell: (e) => <Person name={e.employeeName} detail={e.department} /> },
            { label: 'In', cell: (e) => formatTime(data.day[e._id]?.checkIn) },
            { label: 'Out', cell: (e) => formatTime(data.day[e._id]?.checkOut) },
            {
              label: 'Status',
              cell: (e) => (
                <select aria-label={`Status of ${e.employeeName}`} disabled={stale || saving === e._id} value={data.day[e._id]?.status || ''} onChange={(ev) => mark(e._id, ev.target.value)} className={`input w-40 ${data.day[e._id] ? '' : 'text-ink-3'}`}>
                  <option value="" disabled>Not marked</option>
                  {ATTENDANCE_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              ),
            },
          ]}
          empty={<Empty title={query ? 'Nobody matches' : 'No active employees'} />}
        />
      )}
    </Card>
  );
}

export default function AttendancePanel() {
  const { user } = useAuth();
  const [view, setView] = useState('day');
  return (
    <>
      <PageHeader title="Attendance" description="Times come from the attendance device or the employee portal. You can mark or correct anyone" />
      <Tabs className="mb-6" label="Attendance views" value={view} onChange={setView} items={[['day', 'By day'], ['month', 'By month'], ['office', 'Office location']]} />
      {view === 'day' && <Day />}
      {view === 'month' && <MonthlySummary />}
      {view === 'office' && <OfficeLocation canEdit={runsHr(user)} />}
    </>
  );
}
