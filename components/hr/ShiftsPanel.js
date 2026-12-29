'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';
import { employeesAPI, shiftsAPI } from '../../lib/api';
import { WEEKDAYS, errorText, shiftDays, shiftHours } from '../../lib/people';

const PANEL = 'bg-erp-panel border border-slate-300 card';
const INPUT = 'input-base bg-erp-panel border border-slate-300';
const blank = { name: '', startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5], graceMinutes: 15 };

export default function ShiftsPanel() {
  const [shifts, setShifts] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([shiftsAPI.list(), employeesAPI.list({ status: 'active' })]);
      setShifts(s.data.data);
      setEmployees(e.data.data);
    } catch (err) {
      setShifts((current) => current || []);
      toast.error(errorText(err, 'Could not load shifts'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (call, message) => {
    setSaving(true);
    try {
      await call();
      toast.success(message);
      await load();
      return true;
    } catch (err) {
      toast.error(errorText(err, 'Could not save'));
      return false;
    } finally {
      setSaving(false);
    }
  };
  const reset = () => {
    setEditing(null);
    setForm(blank);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.workingDays.length) {
      toast.error('Choose at least one working day.');
      return;
    }
    const data = { ...form, graceMinutes: Number(form.graceMinutes || 0) };
    if (await run(() => (editing ? shiftsAPI.update(editing, data) : shiftsAPI.create(data)), editing ? 'Shift updated' : 'Shift added')) reset();
  };
  const edit = (s) => {
    setEditing(s._id);
    setForm({ name: s.name, startTime: s.startTime, endTime: s.endTime, workingDays: s.workingDays, graceMinutes: s.graceMinutes });
  };
  const remove = async (s) => {
    if (!confirm(`Delete the ${s.name} shift? Employees on it move to the default shift.`)) return;
    if (await run(() => shiftsAPI.delete(s._id), 'Shift deleted') && editing === s._id) reset();
  };
  const toggleDay = (day) =>
    setForm((f) => ({ ...f, workingDays: f.workingDays.includes(day) ? f.workingDays.filter((d) => d !== day) : [...f.workingDays, day] }));

  const overnight = form.startTime && form.endTime && form.endTime < form.startTime;
  const defaultShift = shifts?.find((s) => s.isDefault);

  return (
    <div className="grid xl:grid-cols-3 gap-6 items-start">
      <form onSubmit={submit} className={`${PANEL} p-6 space-y-4`}>
        <h2 className="font-semibold text-slate-950">{editing ? 'Edit shift' : 'Add shift'}</h2>
        <div>
          <label className="label" htmlFor="shift-name">Name</label>
          <input id="shift-name" required maxLength={60} className={INPUT} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="shift-start">Starts</label>
            <input id="shift-start" type="time" required className={INPUT} value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="shift-end">Ends</label>
            <input id="shift-end" type="time" required className={INPUT} value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </div>
        </div>
        {overnight && <p className="text-xs text-slate-500">Ends the next day. Attendance counts on the day the shift starts.</p>}
        <fieldset>
          <legend className="label">Working days</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map(([day, label]) => (
              <label key={day} className="flex items-center gap-1.5 text-sm text-slate-700 border border-slate-300 rounded-xl px-2.5 py-1.5">
                <input type="checkbox" checked={form.workingDays.includes(day)} onChange={() => toggleDay(day)} /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="shift-grace">Late after (minutes)</label>
          <input id="shift-grace" type="number" min="0" max="240" className={INPUT} value={form.graceMinutes} onChange={(e) => setForm({ ...form, graceMinutes: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <button disabled={saving} className="btn-primary flex-1">{editing ? 'Save shift' : 'Add shift'}</button>
          {editing && <button type="button" onClick={reset} className="btn-ghost">Cancel</button>}
        </div>
      </form>

      <div className="xl:col-span-2 space-y-6 min-w-0">
        <div className={`${PANEL} p-5 md:p-6`}>
          <h2 className="font-semibold text-slate-950">Shifts</h2>
          {!shifts ? (
            <p className="text-sm text-slate-500 py-6 text-center">Loading…</p>
          ) : !shifts.length ? (
            <p className="text-sm text-slate-500 py-6 text-center">No shifts yet. Until you add one, everyone works Monday to Friday and nobody is marked late automatically.</p>
          ) : (
            <ul className="divide-y divide-slate-200 mt-2">
              {shifts.map((s) => (
                <li key={s._id} className="py-4 flex items-center justify-between gap-4 flex-wrap text-sm">
                  <div>
                    <p className="font-semibold text-slate-950">{s.name} {s.isDefault && <span className="badge ml-1">Default</span>}</p>
                    <p className="text-slate-600">{shiftHours(s)}, {shiftDays(s)}</p>
                    <p className="text-slate-500">Late after {s.graceMinutes} minutes</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!s.isDefault && <button disabled={saving} onClick={() => run(() => shiftsAPI.update(s._id, { isDefault: true }), `${s.name} is now the default`)} className="btn-ghost py-2 text-xs">Make default</button>}
                    <button aria-label={`Edit ${s.name}`} onClick={() => edit(s)} className="btn-ghost px-3"><Pencil size={14} /></button>
                    <button aria-label={`Delete ${s.name}`} disabled={saving} onClick={() => remove(s)} className="btn-danger"><Trash2 size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!!shifts?.length && (
          <div className={`${PANEL} overflow-hidden`}>
            <h2 className="font-semibold text-slate-950 p-5">Who works which shift</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr><th className="th">Employee</th><th className="th">Department</th><th className="th">Shift</th></tr></thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e._id} className="border-b border-slate-100">
                      <td className="td font-semibold text-slate-950">{e.employeeName}</td>
                      <td className="td">{e.department || '—'}</td>
                      <td className="td">
                        <select aria-label={`Shift of ${e.employeeName}`} disabled={saving} value={e.shift || ''} onChange={(ev) => run(() => employeesAPI.update(e._id, { shift: ev.target.value || null }), 'Shift assigned')} className={`${INPUT} min-w-[160px]`}>
                          <option value="">Default ({defaultShift?.name})</option>
                          {shifts.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
