'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { attendanceAPI } from '../../lib/api';
import { usePageExport } from '../../hooks/usePageExport';
import { formatMinutes, formatMonth, thisMonth } from '../../lib/people';
import MonthPicker from '../MonthPicker';
import TimesheetTable from '../TimesheetTable';
import { Card, DataTable, Empty, LoadError, Loading } from '../ui';

const COLUMNS = [
  ['workedDays', 'Worked'],
  ['lateDays', 'Late'],
  ['earlyDays', 'Left early'],
  ['halfDays', 'Half days'],
  ['leaveDays', 'Leave'],
  ['absentDays', 'Absent'],
  ['noRecordDays', 'No record'],
  ['missingCheckOuts', 'No check-out'],
  ['correctedDays', 'Corrected'],
];
const RARE = ['earlyDays', 'halfDays', 'missingCheckOuts', 'correctedDays']; // only shown in a month that has them
const hours = (minutes) => (minutes === null ? '' : (minutes / 60).toFixed(2));

// Loads again when `call` changes, and ignores an answer that arrives after a newer question.
function useLoaded(call) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState({});
    call().then((res) => current && setState({ data: res.data.data })).catch(() => current && setState({ failed: true }));
    return () => {
      current = false;
    };
  }, [call, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

function PersonSheet({ id, month }) {
  const { data, failed, retry } = useLoaded(useCallback(() => attendanceAPI.timesheet(id, { month }), [id, month]));
  if (failed) return <LoadError what="the timesheet" onRetry={retry} />;
  return data ? <Card title={data.employeeName} description={formatMonth(month)} flush><TimesheetTable days={data.days} /></Card> : <Card flush><Loading /></Card>;
}

export default function MonthlySummary() {
  const [month, setMonth] = useState(thisMonth());
  const [open, setOpen] = useState(null);
  const { data: rows, failed, retry } = useLoaded(useCallback(() => attendanceAPI.summary({ month }), [month]));
  const exportPage = usePageExport();
  const download = () =>
    exportPage(`attendance in ${formatMonth(month)}`, `attendance-${month}.csv`, [
      ['Employee', 'Department', ...COLUMNS.map(([, label]) => label), 'Late minutes', 'Hours worked', 'Shift hours', 'Overtime hours'],
      ...rows.map((r) => [r.employee.employeeName, r.employee.department, ...COLUMNS.map(([id]) => r[id]), r.lateMinutes, hours(r.workedMinutes), hours(r.expectedMinutes), hours(r.overtimeMinutes)]),
    ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} max={thisMonth()} />
        {open ? (
          <button type="button" onClick={() => setOpen(null)} className="btn-secondary"><ArrowLeft size={16} strokeWidth={1.5} /> All employees</button>
        ) : (
          <button type="button" disabled={!rows?.length} onClick={download} className="btn-secondary"><Download size={16} strokeWidth={1.5} /> Download CSV</button>
        )}
      </div>
      {open ? (
        <PersonSheet id={open} month={month} />
      ) : failed ? (
        <LoadError what="the month" onRetry={retry} />
      ) : (
        <Card title={formatMonth(month)} description="Choose a name to see that person's days" flush>
          {!rows ? (
            <Loading />
          ) : (
            <DataTable
              label={`Attendance in ${formatMonth(month)}`}
              rows={rows}
              rowKey={(r) => r.employee._id}
              columns={[
                { label: 'Employee', cell: (r) => <button type="button" onClick={() => setOpen(r.employee._id)} className="link text-left">{r.employee.employeeName}</button> },
                { label: 'Hours', right: true, cell: (r) => (
                  <span className="whitespace-nowrap font-medium text-ink">
                    {formatMinutes(r.workedMinutes)}
                    {r.expectedMinutes !== null && <span className="block text-[13px] font-normal text-ink-3">of {formatMinutes(r.expectedMinutes)}</span>}
                    {r.overtimeMinutes > 0 && <span className="block text-[13px] font-normal text-brand">{formatMinutes(r.overtimeMinutes)} overtime</span>}
                  </span>
                ) },
                ...COLUMNS.filter(([id]) => !RARE.includes(id) || rows.some((r) => r[id])).map(([id, label]) => ({ label, right: true, cell: (r) => <span className={r[id] ? 'text-ink' : 'text-ink-3'}>{r[id]}</span> })),
              ]}
              empty={<Empty title="No active employees" />}
            />
          )}
        </Card>
      )}
    </div>
  );
}
