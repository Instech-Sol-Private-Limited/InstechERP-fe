import { WEEKDAYS, shiftDays } from './people';

export const PLACES = [['online', 'Online'], ['phone', 'Phone call'], ['office', 'At the office']];
export const STATES = { asked: ['To confirm', 'warn'], booked: ['Booked', 'good'], declined: ['Not possible', 'bad'], cancelled: ['Called off', 'plain'] };

// Where most clients are. The names are theirs, the keys are the standard ones.
export const ZONES = [
  ['America/New_York', 'US Eastern, New York'], ['America/Chicago', 'US Central, Chicago'], ['America/Denver', 'US Mountain, Denver'], ['America/Phoenix', 'Arizona, Phoenix'], ['America/Los_Angeles', 'US Pacific, Los Angeles'],
  ['America/Toronto', 'Canada, Toronto'], ['America/Vancouver', 'Canada, Vancouver'], ['America/Sao_Paulo', 'Brazil, Sao Paulo'], ['Europe/London', 'UK, London'], ['Europe/Dublin', 'Ireland, Dublin'], ['Europe/Berlin', 'Central Europe, Berlin'],
  ['Europe/Athens', 'Eastern Europe, Athens'], ['Europe/Istanbul', 'Turkey, Istanbul'], ['Africa/Lagos', 'Nigeria, Lagos'], ['Africa/Johannesburg', 'South Africa, Johannesburg'], ['Asia/Riyadh', 'Saudi Arabia and Qatar'], ['Asia/Dubai', 'UAE, Dubai'],
  ['Asia/Karachi', 'Pakistan'], ['Asia/Kolkata', 'India'], ['Asia/Singapore', 'Singapore and Malaysia'], ['Asia/Hong_Kong', 'Hong Kong'], ['Asia/Tokyo', 'Japan'], ['Australia/Perth', 'Western Australia, Perth'], ['Australia/Sydney', 'Australia, Sydney'], ['Pacific/Auckland', 'New Zealand, Auckland'],
];
export const cityOf = (zone) => (zone === 'Asia/Karachi' ? 'Pakistan' : (zone || '').split('/').pop().replaceAll('_', ' '));

export const dayIn = (at, timeZone) => new Date(at).toLocaleDateString('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
export const timeIn = (at, timeZone) => new Date(at).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });
// Clients read 9:00 am, and the day, because it is often another one than here.
export const clientTime = (at, timeZone, style = 'short') => new Date(at).toLocaleString('en-GB', { timeZone, weekday: style, day: 'numeric', month: style, hour: 'numeric', minute: '2-digit', hour12: true });
export const spanIn = (m, zone) => `${timeIn(m.start, zone)} to ${timeIn(m.end, zone)}`;
export const minutesOf = (m) => (new Date(m.end) - new Date(m.start)) / 60000;

// The moment at which a clock in this zone shows that day and time.
export function momentOf(day, time, timeZone) {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  const shown = Date.parse(`${dayIn(wanted, timeZone)}T${timeIn(wanted, timeZone)}:00Z`);
  return new Date(wanted - (shown - wanted)).toISOString();
}

// "Mon, Tue, Wed 18:00 to 01:00"
export function hoursLine(hours) {
  const spans = new Map();
  hours.forEach((h) => spans.set(`${h.from} to ${h.to}`, [...(spans.get(`${h.from} to ${h.to}`) || []), h.day]));
  return [...spans].map(([span, days]) => `${days.length === 7 ? 'every day' : days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d)) ? 'Mon to Fri' : shiftDays({ workingDays: days })}, ${span}`).join('; ');
}
export const WEEK = WEEKDAYS;

// What a BD sends the client.
export const invitation = (m, zone, host) => [
  `Hi ${m.clientName.split(' ')[0]},`, '',
  `Your meeting with ${host} is booked.`, '',
  m.title,
  `${clientTime(m.start, m.clientZone || zone, 'long')} (${cityOf(m.clientZone || zone)} time), ${minutesOf(m)} minutes`,
  ...(m.link ? [`Join here: ${m.link}`] : []),
].join('\n');

// A calendar file, which Google Calendar, Outlook and phones all open.
export function saveToCalendar(m, host) {
  const stamp = (at) => new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const safe = (text) => String(text || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  // Lines longer than 75 bytes go on in the next one, after a space.
  const fold = (line) => (line.match(/[\s\S]{1,36}/gu) || []).join('\r\n ');
  const who = m.clientName ? `With ${m.clientName} and ${host}` : `${m.by?.name || ''} and ${host}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Instech Sol//ERP//EN', 'BEGIN:VEVENT', `UID:${m._id}@instech-erp`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(m.start)}`, `DTEND:${stamp(m.end)}`,
    `SUMMARY:${safe(m.title)}`, `DESCRIPTION:${safe([who, m.text, m.link].filter(Boolean).join('\n'))}`, `LOCATION:${safe(m.link || PLACES.find(([k]) => k === m.place)[1])}`, 'END:VEVENT', 'END:VCALENDAR',
  ];
  const url = URL.createObjectURL(new Blob([`${lines.map(fold).join('\r\n')}\r\n`], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'meeting.ics' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
