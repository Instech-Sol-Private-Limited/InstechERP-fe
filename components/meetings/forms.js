'use client';

import { Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { meetingsAPI } from '../../lib/api';
import { PLACES, WEEK, ZONES, cityOf, clientTime, dayIn, minutesOf, momentOf, timeIn } from '../../lib/meetings';
import { errorText, formatDay, plural } from '../../lib/people';
import RecordForm from '../RecordForm';
import { IconButton, Segmented } from '../ui';
import TimePicker from './TimePicker';

// A choice that is not an input of the browser's own.
const Labelled = ({ label, hint, children }) => <div><p className="mb-1.5 text-[13px] text-ink-2">{label}</p>{children}{hint && <p className="mt-1.5 text-[13px] text-ink-3">{hint}</p>}</div>;
const lengths = (data) => data.minutes.map((n) => [n, `${n} min`]);
// The server says what is missing, in the same words, right in the form.
const stop = (message) => { throw { response: { data: { message } } }; };
const Chosen = ({ start, zone, clientZone }) => (start ? <p className="text-ink-2"><span className="font-semibold text-ink">{formatDay(dayIn(start, zone))}, {timeIn(start, zone)}</span>{clientZone && `, which is ${clientTime(start, clientZone)} in ${cityOf(clientZone)}`}</p> : null);

const timeFields = (f, data, except) => [
  { name: 'minutes', wide: true, render: (form, set) => <Labelled label="How long"><Segmented label="How long" items={lengths(data)} value={form.minutes} onChange={(minutes) => set({ minutes })} /></Labelled> },
  { name: 'start', wide: true, render: (form, set) => <Labelled label="When"><TimePicker minutes={form.minutes} zone={data.zone} clientZone={form.clientZone} host={data.host} except={except} value={form.start} onChange={(start) => set({ start })} /></Labelled> },
];
const placeFields = (f, standing) => [
  { name: 'place', label: 'Where', wide: f.place !== 'online', options: PLACES },
  f.place === 'online' && { name: 'link', label: 'Meeting link', type: 'url', optional: true, maxLength: 500, placeholder: 'https://', hint: standing ? "Left empty, the founder's own link is used" : 'You can add it later' },
];
const ZONE = { name: 'clientZone', label: "Client's time zone", options: [['', 'Not known'], ...ZONES], hint: 'Shows each time as the client sees it' };

export function BookForm({ data, lead, run, onSaved, onClose }) {
  const known = [...data.leads.map((l) => [`lead:${l._id}`, [l.clientName, l.title].filter(Boolean).join(', ')]), ...data.projects.filter((p) => p.clientName).map((p) => [`project:${p._id}`, `${p.clientName}, ${p.name}`])];
  const save = async (f) => {
    if (!f.start) stop('Choose a day and a time.');
    const [type, id] = f.about.split(':');
    const client = f.kind === 'client';
    const body = { kind: f.kind, title: f.title, text: f.text, minutes: f.minutes, start: f.start, place: f.place, link: f.place === 'online' ? f.link : '', ...(client ? { clientZone: f.clientZone, clientName: f.clientName, ...(id && { [type]: id }) } : { project: f.project || undefined }) };
    const { data: { data: made } } = await meetingsAPI.create(body);
    await run(async () => {}, made.status === 'asked' ? `Sent. ${data.host} confirms it next` : 'Booked');
    onSaved(made._id);
    return true;
  };
  return (
    <RecordForm
      title={`Book a meeting with ${data.host}`}
      description={data.confirm ? `${data.host} confirms each meeting` : 'Any free time you choose is yours at once'}
      submitLabel={data.confirm ? 'Ask for this time' : 'Book'}
      initial={{ kind: data.kinds[0], about: known.some(([k]) => k === `lead:${lead}`) ? `lead:${lead}` : '', clientName: '', clientZone: '', title: '', text: '', project: '', minutes: 30, start: '', place: 'online', link: '' }}
      derive={(patch) => (patch.kind === 'team' ? { clientZone: '' } : null)}
      summary={(f) => <Chosen start={f.start} zone={data.zone} clientZone={f.clientZone} />}
      onClose={onClose}
      onSave={save}
      sections={(f) => [{ fields: [
        data.kinds.length > 1 && { name: 'kind', wide: true, render: (form, set) => <Labelled label="Who it is with"><Segmented label="Who it is with" items={[['client', 'A client'], ['team', `Just ${data.host.split(' ')[0]} and me`]]} value={form.kind} onChange={(kind) => set({ kind })} /></Labelled> },
        f.kind === 'client' && { name: 'about', label: 'Client', wide: true, options: [['', 'Somebody who is not in the list'], ...known] },
        f.kind === 'client' && !f.about && { name: 'clientName', label: "Client's name", required: true, maxLength: 120 },
        f.kind === 'client' && { ...ZONE, wide: !!f.about },
        { name: 'title', label: 'What it is about', required: true, wide: true, maxLength: 120, placeholder: f.kind === 'client' ? 'Scope and price of the new store' : 'Who joins the team next month' },
        ...timeFields(f, data),
        ...placeFields(f, data.standingLink),
        f.kind === 'team' && data.projects.length > 0 && { name: 'project', label: 'Project', optional: true, wide: true, options: [['', 'None in particular'], ...data.projects.map((p) => [p._id, p.name])] },
        { name: 'text', label: 'What to know before', type: 'textarea', optional: true, wide: true, maxLength: 2000, placeholder: f.kind === 'client' ? 'Budget, what the client expects, what you need from the meeting' : 'What has to be decided, and what you suggest' },
      ].filter(Boolean) }]}
    />
  );
}

export function EditForm({ meeting: m, data, run, onClose }) {
  return (
    <RecordForm
      title="Change the details"
      description="To choose another time, press Move"
      initial={{ title: m.title, text: m.text, place: m.place, link: m.ownLink, clientZone: m.clientZone }}
      onClose={onClose}
      onSave={(f) => run(() => meetingsAPI.update(m._id, { ...f, link: f.place === 'online' ? f.link : '' }), 'Saved')}
      sections={(f) => [{ fields: [
        { name: 'title', label: 'What it is about', required: true, wide: true, maxLength: 120 },
        ...placeFields(f, data.standingLink || data.setting?.link),
        m.kind === 'client' && { ...ZONE, wide: true },
        { name: 'text', label: 'What to know before', type: 'textarea', optional: true, wide: true, maxLength: 2000 },
      ].filter(Boolean) }]}
    />
  );
}

// Others choose from the free times. The founder can move a meeting to any time that is not taken.
export function MoveForm({ meeting: m, data, run, onClose }) {
  const { zone, founder } = data;
  const save = async (f) => {
    const start = founder ? momentOf(f.day, f.time, zone) : f.start;
    if (!start) stop('Choose a day and a time.');
    try {
      const { data: { data: moved } } = await meetingsAPI.move(m._id, { start, minutes: f.minutes });
      await run(async () => {}, moved.status === 'asked' ? `Sent. ${data.host} confirms the new time` : 'Moved');
      return true;
    } catch (err) {
      return stop(errorText(err, 'Could not move it. Please try again.'));
    }
  };
  return (
    <RecordForm
      title="Move the meeting"
      description={`${m.title}. Now ${formatDay(dayIn(m.start, zone))}, ${timeIn(m.start, zone)}`}
      submitLabel="Move"
      initial={{ minutes: minutesOf(m), start: '', clientZone: m.clientZone, day: dayIn(m.start, zone), time: timeIn(m.start, zone) }}
      summary={(f) => <Chosen start={founder ? f.day && f.time && momentOf(f.day, f.time, zone) : f.start} zone={zone} clientZone={m.clientZone} />}
      onClose={onClose}
      onSave={save}
      sections={(f) => [{ fields: founder ? [
        { name: 'day', label: 'Day', type: 'date', required: true, min: dayIn(data.now, zone) },
        { name: 'time', label: 'Starts at', options: QUARTERS },
        timeFields(f, data)[0],
      ] : timeFields(f, data, m._id) }]}
    />
  );
}

export function CloseForm({ meeting: m, no, run, onClose }) {
  return (
    <RecordForm
      title={no ? 'This time is not possible' : 'Call off the meeting'}
      description={m.title}
      submitLabel={no ? 'Say no' : 'Call it off'}
      initial={{ text: '' }}
      onClose={onClose}
      onSave={(f) => run(() => (no ? meetingsAPI.answer(m._id, { ok: false, ...f }) : meetingsAPI.cancel(m._id, f)), no ? 'Answer sent' : 'Called off')}
      sections={[{ fields: [{ name: 'text', label: no ? 'Why, or a time that suits you better' : 'Why', type: 'textarea', required: true, wide: true, maxLength: 1000, ai: false }] }]}
    />
  );
}

const QUARTERS = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`).map((t) => [t, t]);
const SUGGESTED = [1, 2, 3, 4, 5].map((day) => ({ day, from: '16:00', to: '18:00' }));

// One row for each day of the week, with up to three times.
function Hours({ hours, onChange }) {
  const set = (at, patch) => onChange(hours.map((h, i) => (i === at ? { ...h, ...patch } : h)));
  return (
    <ul className="divide-y divide-line rounded-lg border border-line-2">
      {WEEK.map(([day, name]) => {
        const rows = hours.map((h, i) => ({ ...h, i })).filter((h) => h.day === day);
        const like = hours.find((h) => h.day !== day);
        return (
          <li key={day} className="flex gap-3 px-3 py-2.5">
            <label className="flex h-11 w-[68px] shrink-0 cursor-pointer items-center gap-2.5 font-medium sm:h-10"><input type="checkbox" checked={rows.length > 0} onChange={(e) => onChange(e.target.checked ? [...hours, { day, from: like?.from || '16:00', to: like?.to || '18:00' }] : hours.filter((h) => h.day !== day))} /> {name}</label>
            <div className="min-w-0 flex-1 space-y-2">
              {rows.length === 0 && <p className="flex h-11 items-center text-ink-3 sm:h-10">Not free</p>}
              {rows.map((h, n) => (
                <div key={h.i}>
                  <div className="flex items-center gap-2">
                    <select aria-label={`${name}, from`} value={h.from} onChange={(e) => set(h.i, { from: e.target.value })} className="input">{QUARTERS.map(([t]) => <option key={t}>{t}</option>)}</select>
                    <span className="text-ink-3">to</span>
                    <select aria-label={`${name}, until`} value={h.to} onChange={(e) => set(h.i, { to: e.target.value })} className="input">{QUARTERS.map(([t]) => <option key={t}>{t}</option>)}</select>
                    {n === 0 ? <IconButton icon={Plus} label={`Another time on ${name}`} disabled={rows.length > 2} onClick={() => onChange([...hours, { day, from: '20:00', to: '22:00' }])} /> : <IconButton icon={X} label="Remove this time" onClick={() => onChange(hours.filter((_, i) => i !== h.i))} />}
                  </div>
                  {h.to <= h.from && <p className={`mt-1 text-[13px] ${h.to === h.from ? 'text-bad' : 'text-ink-3'}`}>{h.to === h.from ? 'Choose another end' : 'Ends after midnight'}</p>}
                </div>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function HoursForm({ data, run, onClose }) {
  const { setting } = data;
  const number = (name, label, options, hint) => ({ name, label, options, hint });
  return (
    <RecordForm
      title="When people can book you"
      description={`In ${cityOf(data.zone)} time. Nobody can book outside these hours`}
      initial={{ ...setting, hours: setting.hours.length ? setting.hours : SUGGESTED }}
      onClose={onClose}
      onSave={(f) => run(() => meetingsAPI.saveSettings({ hours: f.hours, gap: Number(f.gap), notice: Number(f.notice), ahead: Number(f.ahead), confirm: f.confirm, link: f.link }), 'Saved')}
      sections={[
        { fields: [{ name: 'hours', wide: true, render: (f, set) => <Hours hours={f.hours} onChange={(hours) => set({ hours })} /> }] },
        { fields: [
          { name: 'link', label: 'Your own meeting link', type: 'url', optional: true, wide: true, maxLength: 500, placeholder: 'https://', hint: 'From Google Meet or Zoom. It is used for every online meeting that has no other link' },
          number('gap', 'Free time around a meeting', [[0, 'None'], [15, '15 minutes'], [30, '30 minutes'], [60, 'One hour']]),
          number('notice', 'Book at least', [[1, '1 hour before'], [4, '4 hours before'], [12, '12 hours before'], [24, 'A day before'], [48, 'Two days before']]),
          number('ahead', 'Book up to', [[14, 'Two weeks ahead'], [30, 'A month ahead'], [60, 'Two months ahead']]),
          { name: 'confirm', wide: true, render: (f, set) => <label className="flex items-start gap-2.5"><input type="checkbox" checked={f.confirm} onChange={(e) => set({ confirm: e.target.checked })} className="mt-0.5 shrink-0" /><span>Ask me before a meeting is fixed<span className="block text-[13px] text-ink-3">The time is kept for them until you answer</span></span></label> },
        ] },
      ]}
    />
  );
}

export function BusyForm({ data, run, onClose }) {
  const today = dayIn(data.now, data.zone);
  return (
    <RecordForm
      title="Block time"
      description="Nobody can book you then"
      submitLabel="Block"
      initial={{ from: today, to: today, whole: true, fromTime: '09:00', toTime: '12:00', note: '' }}
      derive={(patch, f) => (patch.from && patch.from > f.to ? { to: patch.from } : null)}
      onClose={onClose}
      onSave={async (f) => {
        const { data: { data: done } } = await meetingsAPI.block({ from: f.from, to: f.to, note: f.note, ...(!f.whole && { fromTime: f.fromTime, toTime: f.toTime }) });
        if (done.meetings) toast(`${plural(done.meetings, 'meeting is', 'meetings are')} already booked in this time. Move or call off what you cannot keep.`, { duration: 8000 });
        return run(async () => {}, 'Blocked');
      }}
      sections={(f) => [{ fields: [
        { name: 'from', label: 'From', type: 'date', required: true, min: today },
        { name: 'to', label: 'Until', type: 'date', required: true, min: f.from },
        { name: 'whole', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={form.whole} onChange={(e) => set({ whole: e.target.checked })} /> Whole days</label> },
        !f.whole && { name: 'fromTime', label: 'Starts at', options: QUARTERS },
        !f.whole && { name: 'toTime', label: 'Ends at', options: QUARTERS },
        { name: 'note', label: 'What for', optional: true, wide: true, maxLength: 120, hint: 'Only you see this' },
      ].filter(Boolean) }]}
    />
  );
}
