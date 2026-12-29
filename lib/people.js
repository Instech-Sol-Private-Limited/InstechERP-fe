export const LEAVE_TYPES = [
  ['annual', 'Annual'],
  ['sick', 'Sick'],
  ['casual', 'Casual'],
  ['unpaid', 'Unpaid'],
  ['other', 'Other'],
];
export const ATTENDANCE_STATUSES = [
  ['present', 'Present'],
  ['late', 'Late'],
  ['half_day', 'Half day'],
  ['absent', 'Absent'],
  ['leave', 'On leave'],
];
const NO_RECORD = { no_record: 'No record' }; // shown on timesheets, never set by HR

const GOOD = 'bg-emerald-50 text-emerald-700 border-emerald-200';
const WARN = 'bg-amber-50 text-amber-700 border-amber-200';
const BAD = 'bg-rose-50 text-rose-700 border-rose-200';
const PLAIN = 'bg-slate-50 text-slate-700 border-slate-200';
const TONES = { present: GOOD, approved: GOOD, active: GOOD, completed: GOOD, late: WARN, half_day: WARN, pending: WARN, no_record: WARN, absent: BAD, rejected: BAD, disabled: BAD };
export const statusTone = (status) => TONES[status] || PLAIN;
export const statusLabel = (status) => ({ ...Object.fromEntries(ATTENDANCE_STATUSES), ...NO_RECORD })[status] || String(status || '').replaceAll('_', ' ');
export const leaveLabel = (type) => Object.fromEntries(LEAVE_TYPES)[type] || type;

// `key` is a calendar day (YYYY-MM-DD), so it is formatted without a time zone shift.
export const formatDay = (key) =>
  key ? new Date(`${String(key).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
export const formatTime = (value) => (value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—');
export const formatMoment = (value) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const formatMinutes = (minutes) => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`);
export const formatRange = (start, end) => (start === end ? formatDay(start) : `${formatDay(start)} to ${formatDay(end)}`);
export const errorText = (err, fallback) => err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || fallback;

// Today's calendar day on this device. The server decides the day of a check-in.
export const localToday = () => new Date().toLocaleDateString('en-CA');

// Monday first; the numbers match the server (0 = Sunday).
export const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const clockTime = (time) => new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
export const shiftHours = (shift) => `${clockTime(shift.startTime)} to ${clockTime(shift.endTime)}`;
export const shiftDays = (shift) => WEEKDAYS.filter(([day]) => shift.workingDays.includes(day)).map(([, label]) => label).join(', ');
