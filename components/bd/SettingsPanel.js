'use client';

import { useEffect, useState } from 'react';
import { bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { toLines } from '../../lib/delivery';
import { FieldGrid } from '../RecordForm';
import { Card, LoadError, PageHeader, PageLoading } from '../ui';

export default function SettingsPanel() {
  const { data, failed, busy, load, run } = useRecords(bdAPI.settings);
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (data) setForm({ profiles: data.profiles.join('\n'), niches: data.niches.join('\n'), followUpDays: data.followUpDays });
  }, [data]);
  if (failed) return <LoadError what="the settings" onRetry={load} />;
  if (!form) return <PageLoading />;
  const save = (e) => {
    e.preventDefault();
    run(() => bdAPI.saveSettings({ profiles: toLines(form.profiles), niches: toLines(form.niches), followUpDays: form.followUpDays }), 'Settings saved');
  };
  return (
    <>
      <PageHeader title="BD settings" description="The choices in the daily log and the leads" />
      <form onSubmit={save} className="max-w-3xl">
        <Card>
          <FieldGrid form={form} set={(patch) => setForm((f) => ({ ...f, ...patch }))} fields={[
            { name: 'profiles', label: 'Upwork profiles', type: 'textarea', rows: 8, hint: 'One on each line. Only names, no logins' },
            { name: 'niches', label: 'Niches', type: 'textarea', rows: 8, hint: 'One on each line' },
            { name: 'followUpDays', label: 'Days until the next follow-up', type: 'number', min: 1, max: 30, step: 1, required: true, hint: 'Suggested each time. People can choose another day' },
          ]} />
          <div className="mt-6 flex justify-end"><button disabled={busy} className="btn-primary">Save settings</button></div>
        </Card>
      </form>
    </>
  );
}
