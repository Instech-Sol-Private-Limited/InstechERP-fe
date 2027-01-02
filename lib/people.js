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
// Every status in the ERP, with its colour and the few names that need spelling out.
const TONES = {
  good: ['present', 'approved', 'active', 'completed', 'paid', 'received', 'on_track', 'open', 'filled', 'hired', 'accepted', 'published', 'given', 'closed', 'done'],
  warn: ['late', 'half_day', 'pending', 'no_record', 'needs_attention', 'at_risk', 'paused', 'hold', 'under_review', 'with_hr', 'with_operations', 'waiting', 'part_paid', 'review'],
  bad: ['absent', 'rejected', 'disabled', 'blocked', 'cancelled', 'amendment_requested', 'terminated', 'overdue'],
  info: ['submitted', 'leave', 'sent', 'interview', 'assessment', 'offer', 'draft', 'in_progress'],
};
export const statusTone = (status) => Object.keys(TONES).find((tone) => TONES[tone].includes(status)) || 'plain';
const NAMES = { ...Object.fromEntries(ATTENDANCE_STATUSES), amendment_requested: 'Changes requested', hold: 'On hold', qa: 'QA', hr: 'HR', with_hr: 'With HR', with_operations: 'With Operations', part_paid: 'Partly paid', given: 'Paid out', todo: 'To do', review: 'To check' };
export const sentence = (value) => {
  const text = String(value || '').replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const statusLabel = (status) => NAMES[status] || sentence(status);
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
const clockRange = (from, to) => `${clockTime(from)} to ${clockTime(to)}`;
export const shiftHours = (shift) => (shift.kind === 'flexible' ? `${formatMinutes(shift.workMinutes)} at any time from ${clockRange(shift.startTime, shift.endTime)}` : clockRange(shift.startTime, shift.endTime));
export const shiftBreak = (shift) => (shift.breakStart && shift.breakEnd ? `Break ${clockRange(shift.breakStart, shift.breakEnd)}${shift.breakPaid === false ? ', not counted as work' : ''}` : '');
export const lateAfter = (shift) => (shift.kind === 'flexible' ? 'never late' : `late after ${shift.graceMinutes} minutes`);
// Why a day counts as absent although somebody was there.
export const WHY_ABSENT = { no_check_in: 'No check-in', no_check_out: 'No check-out' };
export const shiftDays = (shift) => WEEKDAYS.filter(([day]) => shift.workingDays.includes(day)).map(([, label]) => label).join(', ');

// Months are written YYYY-MM.
export const formatMonth = (key, style = 'long') => (key ? new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: style, year: 'numeric', timeZone: 'UTC' }) : 'All months');
export const shiftMonth = (key, by) => {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7);
};
export const thisMonth = () => localToday().slice(0, 7);
export const shortDate = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
