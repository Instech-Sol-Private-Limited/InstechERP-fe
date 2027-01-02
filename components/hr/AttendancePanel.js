'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Check } from 'lucide-react';
import { attendanceAPI, employeesAPI, holidaysAPI, loadFrom } from '../../lib/api';
import { ATTENDANCE_STATUSES, WHY_ABSENT, errorText, formatDay, formatTime, localToday, plural, toDateInput } from '../../lib/people';
import { Card, DataTable, Empty, LoadError, Loading, PageHeader, Person, SearchInput, Tabs } from '../ui';
import { useAuth } from '../../contexts/AuthContext';
import { runsHr } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import MonthlySummary from './MonthlySummary';
import OfficeLocation from './OfficeLocation';

const byEmployee = (res) => Object.fromEntries(res.data.data.filter((r) => r.employee).map((r) => [r.employee._id, r]));

function Day() {
  const confirm = useConfirm();
  const [date, setDate] = useState(localToday());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState({}); // whose row shows a tick
  const [marking, setMarking] = useState('');
  const changes = useRef({});

  const wanted = useRef();
  const load = useCallback(async () => {
    if (!date) return;
    wanted.current = date;
    setFailed(false);
    try {
      const [e, d, h] = await Promise.all([employeesAPI.list({ status: 'active' }), attendanceAPI.list({ date }), holidaysAPI.list({ year: date.slice(0, 4) })]);
      if (wanted.current !== date) return;
      setData({ date, employees: e.data.data, day: byEmployee(d), holiday: h.data.data.find((x) => x.startDate <= date && x.endDate >= date)?.name });
    } catch {
      setFailed(true);
    }
  }, [date]);
  useEffect(() => {
    load();
  }, [load]);

  const put = (employee, row) => setData((d) => (d.date === date ? { ...d, day: { ...d.day, [employee]: row } } : d));
  // The row changes at once, and goes back when the server says no. Only the last of two quick changes counts.
  const mark = async (employee, status) => {
    const before = data.day[employee];
    const turn = (changes.current[employee] || 0) + 1;
    changes.current[employee] = turn;
    const latest = () => changes.current[employee] === turn;
    put(employee, { ...before, status });
    setSaved((s) => ({ ...s, [employee]: false }));
    try {
      const res = await attendanceAPI.mark({ employee, date, status });
      if (!latest()) return;
      put(employee, res.data.data);
      setSaved((s) => ({ ...s, [employee]: true }));
      setTimeout(() => latest() && setSaved((s) => ({ ...s, [employee]: false })), 2000);
    } catch (err) {
      if (latest()) put(employee, before);
      toast.error(errorText(err, 'Could not save attendance'));
    }
  };
  const markRest = async (people) => {
    const yes = await confirm({
      title: `Mark ${plural(people.length, 'person', 'people')} present?`,
      body: `Everyone who is not marked for ${formatDay(date)}. ${date === localToday() ? 'They cannot check in themselves today after this.' : 'Nobody else changes.'}`,
      action: 'Mark present',
      danger: false,
    });
    if (!yes) return;
    setMarking('Checking…');
    let done = 0;
    let missed = 0;
    try {
      // Somebody may have checked in since this list was loaded.
      const now = byEmployee(await loadFrom('new', () => attendanceAPI.list({ date })));
      setData((d) => (d.date === date ? { ...d, day: now } : d));
      const left = people.filter((e) => !now[e._id]);
      for (const e of left) {
        setMarking(`Marking ${done + missed + 1} of ${left.length}`);
        try {
          put(e._id, (await attendanceAPI.mark({ employee: e._id, date, status: 'present' })).data.data);
          done += 1;
        } catch {
          missed += 1;
        }
      }
      if (missed) toast.error(`${done} marked present, ${missed} could not be saved. Please try again.`);
      else toast.success(`${plural(done, 'person', 'people')} marked present`);
    } catch (err) {
      toast.error(errorText(err, 'Could not save attendance'));
    }
    setMarking('');
  };
  if (failed) return <LoadError what="attendance" onRetry={load} />;
  const stale = data?.date !== date;
  const rows = (data?.employees || []).filter((e) => `${e.employeeName} ${e.department}`.toLowerCase().includes(query.trim().toLowerCase()));
  const marked = (data?.employees || []).filter((e) => data.day[e._id]).length;
  const rest = (data?.employees || []).filter((e) => !data.day[e._id] && toDateInput(e.dateOfJoining) <= date);

  return (
    <Card flush>
      <div className="filters border-b border-line p-4">
        <input type="date" aria-label="Day" max={localToday()} value={date} onChange={(e) => setDate(e.target.value)} className="input w-44" />
        <SearchInput value={query} onChange={setQuery} placeholder="Search employees" />
        {data && !stale && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto">
            <p className="text-ink-3">{marked} of {data.employees.length} marked for {formatDay(date)}{data.holiday && `, a holiday (${data.holiday})`}</p>
            {((rest.length > 0 && !data.holiday) || marking) && <button type="button" disabled={!!marking} onClick={() => markRest(rest)} className="btn-secondary">{marking || 'Mark the rest present'}</button>}
          </div>
        )}
      </div>
      {!data ? (
        <Loading />
      ) : (
        <DataTable
          label={`Attendance for ${formatDay(date)}`}
          rows={rows}
          columns={[
            { label: 'Employee', cell: (e) => <Person name={e.employeeName} detail={data.day[e._id]?.why ? `${WHY_ABSENT[data.day[e._id].why]}, counts as absent` : e.department} /> },
            { label: 'In', cell: (e) => formatTime(data.day[e._id]?.checkIn) },
            { label: 'Out', cell: (e) => formatTime(data.day[e._id]?.checkOut) },
            {
              label: 'Status',
              cell: (e) => (
                <span className="relative flex items-center gap-2">
                  <select aria-label={`Status of ${e.employeeName}`} disabled={stale || !!marking} value={data.day[e._id]?.status || ''} onChange={(ev) => mark(e._id, ev.target.value)} className={`input w-40 max-w-full ${data.day[e._id] ? '' : 'text-ink-3'}`}>
                    <option value="" disabled>Not marked</option>
                    {ATTENDANCE_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <span role="status" className="text-[13px] font-medium text-brand max-md:absolute max-md:-top-6 max-md:right-0 md:w-16">{saved[e._id] && <span className="flex animate-fade items-center gap-1"><Check size={14} strokeWidth={2.5} /> Saved</span>}</span>
                </span>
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
