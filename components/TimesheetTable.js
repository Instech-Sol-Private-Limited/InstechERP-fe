import StatusBadge from './StatusBadge';
import { formatDay, formatMinutes, formatTime } from '../lib/people';

// The days of a monthly timesheet, for the employee's portal and for HR.
export default function TimesheetTable({ days }) {
  if (!days.length) return <p className="text-sm text-slate-500 py-6 text-center">Nothing recorded for this month.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="th">Day</th>
            <th className="th">Status</th>
            <th className="th">In</th>
            <th className="th">Out</th>
            <th className="th text-right">Hours</th>
            <th className="th">Note</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date} className="border-b border-slate-100">
              <td className="td whitespace-nowrap">{formatDay(d.date)}</td>
              <td className="td"><StatusBadge status={d.status} /></td>
              <td className="td whitespace-nowrap">
                {formatTime(d.checkIn)}
                {d.lateMinutes > 0 && <span className="block text-xs text-amber-700">{formatMinutes(d.lateMinutes)} late</span>}
              </td>
              <td className="td whitespace-nowrap">{d.missingCheckOut ? <span className="text-amber-700">Missing</span> : formatTime(d.checkOut)}</td>
              <td className="td text-right whitespace-nowrap">{d.minutes ? formatMinutes(d.minutes) : '—'}</td>
              <td className="td">{d.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
