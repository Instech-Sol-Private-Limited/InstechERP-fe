'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { attendanceAPI, employeesAPI } from '../../lib/api';
import { ATTENDANCE_STATUSES, errorText, formatDay, formatTime, localToday } from '../../lib/people';

const PANEL = 'bg-erp-panel border border-slate-300 card';

export default function AttendancePanel({ month }) {
  const [date, setDate] = useState(localToday());
  const [employees, setEmployees] = useState([]);
  const [day, setDay] = useState({});
  const [monthRows, setMonthRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);

  const load = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const [e, d, m] = await Promise.all([
        employeesAPI.list({ status: 'active' }),
        attendanceAPI.list({ date }),
        attendanceAPI.list({ month: month || undefined }),
      ]);
      setEmployees(e.data.data);
      setDay(Object.fromEntries(d.data.data.filter((r) => r.employee).map((r) => [r.employee._id, r])));
      setMonthRows(m.data.data);
    } catch (err) {
      toast.error(errorText(err, 'Could not load attendance'));
    } finally {
      setLoading(false);
    }
  }, [date, month]);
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

  const totals = {};
  monthRows.forEach((r) => {
    if (!r.employee) return;
    const row = (totals[r.employee._id] ||= { name: r.employee.employeeName });
    row[r.status] = (row[r.status] || 0) + 1;
  });

  return (
    <div className="space-y-6">
      <div className={`${PANEL} overflow-hidden`}>
        <div className="p-5 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-semibold text-slate-950">Attendance for {formatDay(date)}</h2>
            <p className="text-sm text-slate-500">Employees check in from their portal. Mark or correct anyone here.</p>
          </div>
          <div>
            <label className="label" htmlFor="attendance-date">Day</label>
            <input id="attendance-date" type="date" max={localToday()} value={date} onChange={(e) => setDate(e.target.value)} className="input-base bg-erp-panel border border-slate-300" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><th className="th">Employee</th><th className="th">In</th><th className="th">Out</th><th className="th">Status</th></tr></thead>
            <tbody>
              {employees.map((e) => {
                const row = day[e._id];
                return (
                  <tr key={e._id} className="border-b border-slate-100">
                    <td className="td"><p className="font-semibold text-slate-950">{e.employeeName}</p><p className="text-xs text-slate-500">{e.department || '—'}</p></td>
                    <td className="td whitespace-nowrap">{formatTime(row?.checkIn)}</td>
                    <td className="td whitespace-nowrap">{formatTime(row?.checkOut)}</td>
                    <td className="td">
                      <select aria-label={`Status of ${e.employeeName}`} disabled={loading || saving === e._id} value={row?.status || ''} onChange={(ev) => mark(e._id, ev.target.value)} className="input-base bg-erp-panel border border-slate-300 min-w-[130px]">
                        <option value="" disabled>Not marked</option>
                        {ATTENDANCE_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && !employees.length && <p className="text-sm text-slate-500 p-6 text-center">No active employees.</p>}
        </div>
      </div>
      <div className={`${PANEL} overflow-hidden`}>
        <h2 className="font-semibold text-slate-950 p-5">Totals for {month || 'this month'}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr><th className="th">Employee</th>{ATTENDANCE_STATUSES.map(([v, label]) => <th key={v} className="th text-right">{label}</th>)}</tr></thead>
            <tbody>
              {Object.entries(totals).map(([id, row]) => (
                <tr key={id} className="border-b border-slate-100">
                  <td className="td font-semibold text-slate-950">{row.name}</td>
                  {ATTENDANCE_STATUSES.map(([v]) => <td key={v} className="td text-right">{row[v] || 0}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !Object.keys(totals).length && <p className="text-sm text-slate-500 p-6 text-center">No attendance recorded.</p>}
        </div>
      </div>
    </div>
  );
}
