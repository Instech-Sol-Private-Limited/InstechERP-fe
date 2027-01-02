'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { attendanceAPI } from '../../lib/api';
import { errorText, formatDay } from '../../lib/people';
import { Field } from '../RecordForm';
import { Card, LoadError, Loading } from '../ui';

export const ABSENCE_RULES = [
  ['noRecordAbsent', 'No check-in counts as absent', 'Only for people on the attendance device, and only on days when the device recorded somebody.'],
  ['missingCheckOutAbsent', 'No check-out counts as absent', 'Once the day is over. A correction or HR can still change the day.'],
];

export default function AttendanceRules({ canEdit }) {
  const [form, setForm] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setForm((await attendanceAPI.rules()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const number = (v) => (v === '' || v === null ? null : Number(v));
      setForm((await attendanceAPI.saveRules({ ...form, earlyLeaveMinutes: number(form.earlyLeaveMinutes), overtimeAfterMinutes: number(form.overtimeAfterMinutes) })).data.data);
      toast.success('Rules saved');
    } catch (err) {
      toast.error(errorText(err, 'Could not save the rules'));
    } finally {
      setBusy(false);
    }
  };

  if (failed) return <LoadError what="the rules" onRetry={load} />;
  if (!form) return <Card flush><Loading /></Card>;
  return (
    <Card title="How a day is counted" description="For everybody. When someone is late is set on each shift">
      <form onSubmit={save} className="max-w-2xl space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Left early after, in minutes" hint="Before the end of the shift. Empty: not shown">
            <input type="number" min="0" max="240" disabled={!canEdit} value={form.earlyLeaveMinutes ?? ''} onChange={(e) => set({ earlyLeaveMinutes: e.target.value })} className="input" />
          </Field>
          <Field label="Overtime from, in minutes" hint="After the end of the shift. Empty: not shown">
            <input type="number" min="0" max="600" disabled={!canEdit} value={form.overtimeAfterMinutes ?? ''} onChange={(e) => set({ overtimeAfterMinutes: e.target.value })} className="input" />
          </Field>
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-1 font-semibold">Absent days</legend>
          <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">Absent days are taken off the salary. These rules count from the day you turn them on.</p>
          {ABSENCE_RULES.map(([key, label, about]) => (
            <label key={key} className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" disabled={!canEdit} checked={!!form[key]} onChange={(e) => set({ [key]: e.target.checked })} className="mt-1 shrink-0" />
              <span>{label}<span className="block text-[13px] text-ink-3">{about}{form[`${key}Since`] && ` On since ${formatDay(form[`${key}Since`])}.`}</span></span>
            </label>
          ))}
        </fieldset>
        {canEdit && <button disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save rules'}</button>}
      </form>
    </Card>
  );
}
