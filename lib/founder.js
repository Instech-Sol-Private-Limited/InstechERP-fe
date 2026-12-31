import { addDays, lastDayOf } from './accounts';
import { shiftMonth } from './people';

export const STATES = { good: ['good', 'Good'], watch: ['warn', 'Keep an eye on it'], bad: ['bad', 'Needs action'], unknown: ['plain', 'Not known yet'] };
export const GOAL_STATES = { met: ['good', 'Reached'], on_track: ['good', 'On track'], behind: ['warn', 'Behind'], missed: ['bad', 'Not reached'], dropped: ['plain', 'Dropped'], unknown: ['plain', 'Not known yet'] };
export const RESULTS = [['good', 'It turned out well'], ['mixed', 'Partly'], ['bad', 'It did not work']];

// 26%, 3 months, 4.5 of 5. Rupees go through useMoney instead.
export const withUnit = (value, unit) => {
  const n = Number(value).toLocaleString('en-US', { maximumFractionDigits: 1 });
  return unit === '%' ? `${n}%` : `${n}${unit ? ` ${value === 1 ? unit.replace(/s$/, '') : unit}` : ''}`;
};

// The same sums as utils/founder/cash.js in the backend, for when somebody tries out a change.
export function outlook(start, events, today) {
  let balance = start;
  let lowest = { day: today, balance };
  let emptyOn = start < 0 ? today : null;
  const months = {};
  const byDay = {};
  events.forEach((e) => { (byDay[e.day] ||= []).push(e); });
  const balances = [[today, start]];
  Object.keys(byDay).sort().forEach((day) => {
    const row = (months[day.slice(0, 7)] ||= { month: day.slice(0, 7), in: 0, out: 0, end: 0 });
    byDay[day].forEach((e) => {
      row[e.amount > 0 ? 'in' : 'out'] += Math.abs(e.amount);
      balance += e.amount;
    });
    row.end = balance;
    balances.push([day, balance]);
    if (balance < lowest.balance) lowest = { day, balance };
    if (balance < 0 && !emptyOn) emptyOn = day;
  });
  return { months: Object.values(months).sort((a, b) => a.month.localeCompare(b.month)), lowest, emptyOn, end: balance, on: (day) => balances.filter(([d]) => d <= day).pop()?.[1] ?? start };
}

export const NO_CHANGE = { people: '', salary: '', hireFrom: '', client: '', weeks: 0, work: '', cost: '', costMonth: '' };
export const hasChange = (c) => !!((Number(c.people) && Number(c.salary)) || c.client || c.weeks || Number(c.work) || Number(c.cost));

export function withChanges(data, c) {
  const { today, until, payday } = data;
  const month = today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i));
  const events = data.events
    // Work that is finished is still paid. What was only planned is gone.
    .filter((e) => !(c.client && e.client === c.client && e.state === 'planned'))
    .map((e) => (c.weeks && e.kind === 'client' ? { ...e, day: addDays(e.day, c.weeks * 7) } : e));
  const day = (m, d) => `${m}-${String(d).padStart(2, '0')}`;
  if (Number(c.people) && Number(c.salary)) {
    const from = c.hireFrom || shiftMonth(month, 1);
    // A salary is paid in the month after.
    months.filter((m) => m > from).forEach((m) => events.push({ kind: 'try', day: day(m, payday), name: `Salaries for ${c.people} more`, amount: -Number(c.people) * Number(c.salary) }));
  }
  if (Number(c.work)) months.slice(1).forEach((m) => events.push({ kind: 'try', day: lastDayOf(m), name: 'New work', amount: Number(c.work) }));
  if (Number(c.cost)) events.push({ kind: 'try', day: c.costMonth && c.costMonth !== month ? day(c.costMonth, 1) : today, name: 'One-time cost', amount: -Number(c.cost) });
  return events.filter((e) => e.day <= until);
}

// One point for every week, and the end of the last month.
export const weeksOf = ({ today, until }) => {
  const days = [];
  for (let d = today; d < until; d = addDays(d, 7)) days.push(d);
  return [...days, until];
};

export const quarterLabel = (q) => `${['January to March', 'April to June', 'July to September', 'October to December'][Number(q[6]) - 1]} ${q.slice(0, 4)}`;
export const moveQuarter = (q, by) => {
  const n = Number(q.slice(0, 4)) * 4 + Number(q[6]) - 1 + by;
  return `${Math.floor(n / 4)}-Q${(n % 4) + 1}`;
};
