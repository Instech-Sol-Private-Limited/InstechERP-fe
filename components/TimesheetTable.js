import { Badge, DataTable, Empty, StatusBadge } from './ui';
import { WHY_ABSENT, formatDay, formatMinutes, formatTime } from '../lib/people';

// The days of a monthly timesheet, for the employee's portal and for HR.
export default function TimesheetTable({ days, actions }) {
  return (
    <DataTable
      label="Timesheet"
      rows={days}
      actions={actions}
      rowKey={(d) => d.date}
      columns={[
        { label: 'Day', cell: (d) => <span className="whitespace-nowrap font-medium">{formatDay(d.date)}</span> },
        { label: 'Status', cell: (d) => <span className="inline-flex flex-wrap justify-end gap-1 md:justify-start"><StatusBadge status={d.status} />{d.corrected && <Badge tone="info">Corrected</Badge>}</span> },
        { label: 'In', cell: (d) => <span className="whitespace-nowrap">{formatTime(d.checkIn)}{d.missingCheckIn && !d.why && <span className="text-warn"> Missing</span>}{d.lateMinutes > 0 && <span className="block text-[13px] text-warn">{formatMinutes(d.lateMinutes)} late</span>}</span> },
        { label: 'Out', cell: (d) => (d.missingCheckOut ? <span className="text-warn">Missing</span> : <span className="whitespace-nowrap">{formatTime(d.checkOut)}{d.earlyMinutes > 0 && <span className="block text-[13px] text-warn">{formatMinutes(d.earlyMinutes)} early</span>}</span>) },
        { label: 'Hours', right: true, cell: (d) => <span className="whitespace-nowrap">{d.minutes ? formatMinutes(d.minutes) : '—'}{d.overtimeMinutes > 0 && <span className="block text-[13px] text-brand">{formatMinutes(d.overtimeMinutes)} overtime</span>}</span> },
        { label: 'Note', cell: (d) => [d.holiday, WHY_ABSENT[d.why], d.note].filter(Boolean).join('. ') || '—' },
      ]}
      empty={<Empty title="Nothing recorded for this month" />}
    />
  );
}
