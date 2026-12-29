'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { employeesAPI, shiftsAPI } from '../../lib/api';
import { WEEKDAYS, errorText, plural, shiftDays, shiftHours } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person } from '../ui';

const blank = { name: '', startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5], graceMinutes: 15 };

const DayPicker = (form, set) => (
  <fieldset>
    <legend className="mb-1.5 text-[13px] text-ink-2">Working days</legend>
    <div className="flex flex-wrap gap-2">
      {WEEKDAYS.map(([day, label]) => (
        <label key={day} className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-2 px-3">
          <input type="checkbox" checked={form.workingDays.includes(day)} onChange={() => set({ workingDays: form.workingDays.includes(day) ? form.workingDays.filter((d) => d !== day) : [...form.workingDays, day] })} /> {label}
        </label>
      ))}
    </div>
  </fieldset>
);

export default function ShiftsPanel() {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [s, e] = await Promise.all([shiftsAPI.list(), employeesAPI.list({ status: 'active' })]);
      setData({ shifts: s.data.data, employees: e.data.data });
    } catch {
      setFailed(true);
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
    } catch (err) {
      toast.error(errorText(err, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };
  const save = async ({ _id, name, startTime, endTime, workingDays, graceMinutes }) => {
    if (!workingDays.length) {
      toast.error('Choose at least one working day');
      return false;
    }
    const payload = { name, startTime, endTime, workingDays, graceMinutes: Number(graceMinutes || 0) };
    await (_id ? shiftsAPI.update(_id, payload) : shiftsAPI.create(payload));
    toast.success(_id ? 'Shift updated' : 'Shift added');
    load();
    return true;
  };
  const remove = async (s) => {
    if (await confirm({ title: `Delete the ${s.name} shift?`, body: 'Employees on it move to the default shift.' })) run(() => shiftsAPI.delete(s._id), 'Shift deleted');
  };
  if (failed) return <LoadError what="shifts" onRetry={load} />;
  const { shifts = [], employees = [] } = data || {};
  const defaultShift = shifts.find((s) => s.isDefault);
  const add = <button type="button" onClick={() => setEditing(blank)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add shift</button>;
  const people = (s) => employees.filter((e) => (e.shift ? e.shift === s._id : s.isDefault)).length;

  return (
    <>
      <PageHeader title="Shifts" description="Working hours and days, and when someone counts as late" actions={add} />
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${editing.name}` : 'Add shift'}
          submitLabel={editing._id ? 'Save changes' : 'Add shift'}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={save}
          sections={(form) => [
            {
              fields: [
                { name: 'name', label: 'Name', required: true, maxLength: 60, wide: true, placeholder: 'Morning' },
                { name: 'startTime', label: 'Starts', type: 'time', required: true },
                { name: 'endTime', label: 'Ends', type: 'time', required: true, hint: form.endTime < form.startTime ? 'Ends the next day; counts on the day it starts' : undefined },
                { name: 'workingDays', wide: true, render: DayPicker },
                { name: 'graceMinutes', label: 'Late after, in minutes', type: 'number', max: 240 },
              ],
            },
          ]}
        />
      )}
      {!data ? (
        <Card flush><Loading /></Card>
      ) : !shifts.length ? (
        <Card flush><Empty title="No shifts yet" action={add}>Until you add one, everyone works Monday to Friday and nobody is marked late automatically.</Empty></Card>
      ) : (
        <div className="space-y-6">
          <Card flush>
            <ul className="divide-y divide-line">
              {shifts.map((s) => (
                <li key={s._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="flex items-center gap-2 font-medium">{s.name} {s.isDefault && <Badge>Default</Badge>}</p>
                    <p className="text-ink-2">{shiftHours(s)}, {shiftDays(s)}</p>
                    <p className="text-[13px] text-ink-3">{plural(people(s), 'person', 'people')}, late after {s.graceMinutes} minutes</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!s.isDefault && <button type="button" disabled={saving} onClick={() => run(() => shiftsAPI.update(s._id, { isDefault: true }), `${s.name} is now the default`)} className="btn-quiet btn-sm">Make default</button>}
                    <IconButton icon={Pencil} label={`Edit ${s.name}`} disabled={saving} onClick={() => setEditing(s)} />
                    <IconButton icon={Trash2} label={`Delete ${s.name}`} disabled={saving} onClick={() => remove(s)} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Who works which shift" flush>
            <DataTable
              label="Who works which shift"
              rows={employees}
              columns={[
                { label: 'Employee', cell: (e) => <Person name={e.employeeName} detail={e.department} /> },
                {
                  label: 'Shift',
                  cell: (e) => (
                    <select aria-label={`Shift of ${e.employeeName}`} disabled={saving} value={e.shift || ''} onChange={(ev) => run(() => employeesAPI.update(e._id, { shift: ev.target.value || null }), 'Shift assigned')} className="input w-48">
                      <option value="">Default ({defaultShift?.name})</option>
                      {shifts.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </select>
                  ),
                },
              ]}
              empty={<Empty title="No active employees" />}
            />
          </Card>
        </div>
      )}
    </>
  );
}
