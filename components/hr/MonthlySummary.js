'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, Download } from 'lucide-react';
import { attendanceAPI } from '../../lib/api';
import { downloadCsv } from '../../lib/csv';
import { errorText, formatMinutes, localToday } from '../../lib/people';
import TimesheetTable from '../TimesheetTable';

const PANEL = 'bg-erp-panel border border-slate-300 card';
const COLUMNS = [
  ['workedDays', 'Worked'],
  ['lateDays', 'Late'],
  ['halfDays', 'Half days'],
  ['leaveDays', 'Leave'],
  ['absentDays', 'Absent'],
  ['noRecordDays', 'No record'],
  ['missingCheckOuts', 'No check-out'],
];
const hours = (minutes) => (minutes === null ? '' : (minutes / 60).toFixed(2));

// `version` changes when attendance was edited, so the totals are loaded again.
export default function MonthlySummary({ month, version }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [sheet, setSheet] = useState(null);
  const key = month || localToday().slice(0, 7);

  useEffect(() => {
    let current = true;
    attendanceAPI
      .summary({ month: key })
      .then((res) => current && setRows(res.data.data))
      .catch((err) => {
        if (!current) return;
        setRows([]);
        toast.error(errorText(err, 'Could not load the monthly summary'));
      });
    return () => {
      current = false;
    };
  }, [key, version]);

  useEffect(() => {
    if (!open) return undefined;
    let current = true;
    attendanceAPI
      .timesheet(open, { month: key })
      .then((res) => current && setSheet(res.data.data))
      .catch((err) => {
        if (!current) return;
        setOpen(null);
        toast.error(errorText(err, 'Could not load the timesheet'));
      });
    return () => {
      current = false;
    };
  }, [open, key, version]);

  const show = (id) => {
    setSheet(null);
    setOpen(id);
  };
  const download = () =>
    downloadCsv(`attendance-${key}.csv`, [
      ['Employee', 'Department', ...COLUMNS.map(([, label]) => label), 'Late minutes', 'Hours worked', 'Shift hours'],
      ...rows.map((r) => [r.employee.employeeName, r.employee.department, ...COLUMNS.map(([id]) => r[id]), r.lateMinutes, hours(r.workedMinutes), hours(r.expectedMinutes)]),
    ]);

  if (open) {
    return (
      <div className={`${PANEL} p-5`}>
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <h2 className="font-semibold text-slate-950">{sheet ? `${sheet.employeeName}, ${key}` : 'Loading…'}</h2>
          <button onClick={() => setOpen(null)} className="btn-ghost flex items-center gap-2"><ArrowLeft size={14} /> All employees</button>
        </div>
        {sheet && <TimesheetTable days={sheet.days} />}
      </div>
    );
  }
  return (
    <div className={`${PANEL} overflow-hidden`}>
      <div className="p-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-semibold text-slate-950">Monthly summary for {key}</h2>
          <p className="text-sm text-slate-500">Choose a name to see that person&apos;s timesheet.</p>
        </div>
        {!!rows?.length && <button onClick={download} className="btn-ghost flex items-center gap-2"><Download size={14} /> Download CSV</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="th">Employee</th>
              {COLUMNS.map(([id, label]) => <th key={id} className="th text-right">{label}</th>)}
              <th className="th text-right">Hours</th>
              <th className="th text-right">Shift hours</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr key={r.employee._id} className="border-b border-slate-100">
                <td className="td"><button onClick={() => show(r.employee._id)} className="font-semibold text-slate-950 underline underline-offset-2 text-left">{r.employee.employeeName}</button></td>
                {COLUMNS.map(([id]) => <td key={id} className="td text-right">{r[id]}</td>)}
                <td className="td text-right whitespace-nowrap">{formatMinutes(r.workedMinutes)}</td>
                <td className="td text-right whitespace-nowrap">{r.expectedMinutes === null ? '—' : formatMinutes(r.expectedMinutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows && !rows.length && <p className="text-sm text-slate-500 p-6 text-center">No active employees.</p>}
      </div>
    </div>
  );
}
