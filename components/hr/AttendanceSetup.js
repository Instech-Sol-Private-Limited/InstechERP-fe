'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, FileJson } from 'lucide-react';
import { attendanceAPI } from '../../lib/api';
import { errorText, formatRange, lateAfter, plural, shiftBreak, shiftDays, shiftHours } from '../../lib/people';
import { Badge, Card, DataTable, PageHeader } from '../ui';
import { ABSENCE_RULES } from './AttendanceRules';

const STATES = { new: ['good', 'New'], changed: ['warn', 'Changes'], same: ['plain', 'No change'] };
const MINUTES = { earlyLeaveMinutes: 'Left early after', overtimeAfterMinutes: 'Overtime from' };

// Shifts, rules, holidays and who works which shift, from one prepared file. Nothing is saved before the last button.
export default function AttendanceSetup({ onDone }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [people, setPeople] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [absence, setAbsence] = useState({});

  const read = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!chosen) return;
    setBusy(true);
    try {
      const content = await chosen.text().then(JSON.parse).catch(() => null);
      const { data } = (await attendanceAPI.planSetup(content)).data;
      setFile(content);
      setPlan(data);
      setPeople(data.people.map((p) => p.employee || ''));
      setHolidays(data.holidays.map((h) => !h.suggested && !h.exists));
      // These two cut salaries, so they can be switched off here.
      setAbsence(Object.fromEntries(data.rules.filter((r) => typeof r.value === 'boolean').map((r) => [r.key, !!(r.now || r.value)])));
    } catch (err) {
      toast.error(errorText(err, 'Could not check the file'));
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      const minutes = Object.fromEntries(plan.rules.filter((r) => r.key in MINUTES).map((r) => [r.key, r.value]));
      const { data } = (await attendanceAPI.setUp(file, { people: people.map((id) => id || null), holidays, rules: { ...minutes, ...absence } })).data;
      toast.success(`Saved. ${plural(data.shifts, 'shift')}, ${plural(data.holidays, 'holiday')} and ${plural(data.people, 'person', 'people')} set up`);
      data.skipped.forEach((text) => toast.error(text, { duration: 10000 }));
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the setup'));
      setBusy(false);
    }
  };

  const employee = (id) => plan.employees.find((e) => e._id === id);
  const twice = people.some((id, i) => id && people.indexOf(id) !== i);
  const left = plan ? plan.employees.filter((e) => !people.includes(e._id)) : [];
  const standard = plan?.shifts.find((s) => s.standard)?.name;
  const back = <button type="button" onClick={onDone} className="btn-secondary"><ArrowLeft size={16} strokeWidth={1.5} /> Shifts</button>;
  return (
    <>
      <PageHeader title="Set up from a file" description="Shifts, rules, holidays and who works which shift" actions={back} />
      <input ref={input} type="file" accept=".json,application/json" aria-label="Setup file" onChange={read} className="hidden" />
      {!plan ? (
        <Card>
          <p className="mb-4 text-ink-2">Choose the prepared file. You see everything first, and nothing is saved until you say so.</p>
          <button type="button" disabled={busy} onClick={() => input.current.click()} className="btn-primary"><FileJson size={16} strokeWidth={1.5} /> {busy ? 'Checking…' : 'Choose file'}</button>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card title="Shifts" description={standard && `${standard} is for everybody without a shift of their own`} flush>
            <DataTable
              label="Shifts in the file"
              rows={plan.shifts}
              rowKey={(s) => s.name}
              columns={[
                { label: 'Shift', cell: (s) => <span className="font-medium">{s.name}</span> },
                { label: 'Hours', cell: (s) => <span>{shiftHours(s)}<span className="block text-[13px] text-ink-3">{shiftDays(s)}</span></span> },
                { label: 'Rules', cell: (s) => <span>{lateAfter(s).replace(/^./, (c) => c.toUpperCase())}{shiftBreak(s) && <span className="block text-[13px] text-ink-3">{shiftBreak(s)}</span>}</span> },
                { label: 'In the ERP', cell: (s) => <Badge tone={STATES[s.state][0]} dot>{STATES[s.state][1]}</Badge> },
              ]}
            />
          </Card>
          <Card title="Who works which shift" description="Check the names. Choose nobody to leave a line out" flush>
            <DataTable
              label="Who works which shift"
              rows={plan.people.map((p, i) => ({ ...p, i }))}
              rowKey={(p) => p.i}
              columns={[
                { label: 'In the file', cell: (p) => <span className="font-medium">{p.name}</span> },
                { label: 'Employee', cell: (p) => (
                  <select aria-label={`Employee for ${p.name}`} value={people[p.i]} onChange={(e) => setPeople((all) => all.map((id, i) => (i === p.i ? e.target.value : id)))} className={`input w-56 max-w-full ${people[p.i] ? '' : 'text-ink-3'}`}>
                    <option value="">Nobody</option>
                    {plan.employees.map((e) => <option key={e._id} value={e._id}>{e.employeeName}</option>)}
                  </select>
                ) },
                { label: 'Shift now', cell: (p) => employee(people[p.i])?.shiftName || '—' },
                { label: 'New shift', cell: (p) => p.shift },
                { label: 'Device ID', cell: (p) => employee(people[p.i])?.deviceUserId || (people[p.i] && p.deviceUserId ? `${p.deviceUserId} (new)` : '—') },
              ]}
            />
            {left.length > 0 && <p className="border-t border-line px-5 py-4 text-ink-3">Not in the file, so unchanged: {left.map((e) => e.employeeName).join(', ')}</p>}
          </Card>
          <Card title="Rules">
            <div className="space-y-4">
              {plan.rules.filter((r) => r.key in MINUTES).map((r) => <p key={r.key}>{MINUTES[r.key]} {r.value} minutes</p>)}
              <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Absent days are taken off the salary until a correction is approved. These two count from the day they are turned on.</p>
              {ABSENCE_RULES.filter(([key]) => key in absence).map(([key, label, about]) => (
                <label key={key} className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={absence[key]} onChange={(e) => setAbsence((a) => ({ ...a, [key]: e.target.checked }))} className="mt-1 shrink-0" />
                  <span>{label}<span className="block text-[13px] text-ink-3">{about}</span></span>
                </label>
              ))}
            </div>
          </Card>
          <Card title="Holidays" description="Tick the days your company is off">
            <div className="space-y-3">
              {plan.holidays.map((h, i) => (
                <label key={`${h.name}${h.startDate}`} className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" disabled={h.exists} checked={holidays[i]} onChange={(e) => setHolidays((all) => all.map((on, x) => (x === i ? e.target.checked : on)))} className="mt-1 shrink-0" />
                  <span>{h.name}<span className="block text-[13px] text-ink-3">{formatRange(h.startDate, h.endDate)}{h.confirmed === false && ', expected date, to be confirmed'}{h.exists && ', already in the ERP'}</span></span>
                </label>
              ))}
            </div>
          </Card>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {twice && <p role="alert" className="font-medium text-bad">Two lines are for the same employee.</p>}
            <button type="button" disabled={busy} onClick={() => input.current.click()} className="btn-secondary">Choose another file</button>
            <button type="button" disabled={busy || twice} onClick={save} className="btn-primary">{busy ? 'Saving…' : 'Save this setup'}</button>
          </div>
        </div>
      )}
    </>
  );
}
