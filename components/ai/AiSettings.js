'use client';

import { useState } from 'react';
import { aiAPI } from '../../lib/api';
import { forgetAi } from '../../hooks/useAi';
import { Field } from '../RecordForm';
import { Card } from '../ui';

const SWITCHES = [
  ['document', 'Documents', 'Write, change and check letters, contracts and proposals'],
  ['email', 'Emails', 'Write and answer emails. It only reads the email somebody is answering'],
  ['request', 'Requests', 'Requests to HR, reports, and the answers to them'],
  ['analysis', 'Company analysis', 'Only for the Super Admin and the Operations Manager'],
  ['weekly', 'A new analysis every Monday', 'You get a notification when it is ready'],
  ['salaries', 'Documents with a salary', 'Off: they are never sent to the AI'],
];

export default function AiSettings({ settings, busy, run }) {
  const [form, setForm] = useState(settings);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const save = (e) => {
    e.preventDefault();
    run(async () => { await aiAPI.settings({ ...form, limitUSD: Number(form.limitUSD) }); forgetAi(); }, 'Saved');
  };
  return (
    <Card title="What the AI may be used for">
      <form onSubmit={save} className="space-y-6">
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {SWITCHES.map(([key, label, about]) => (
            <label key={key} className={`flex cursor-pointer items-start gap-3 ${key === 'weekly' && !form.analysis ? 'opacity-60' : ''}`}>
              <input type="checkbox" className="mt-1" disabled={key === 'weekly' && !form.analysis} checked={!!form[key]} onChange={(e) => set({ [key]: e.target.checked })} />
              <span><span className="block font-medium">{label}</span><span className="block text-[13px] text-ink-3">{about}</span></span>
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          <Field label="Stop at, in dollars a month"><input type="number" required min={1} max={1000} step={1} className="input" value={form.limitUSD} onChange={(e) => set({ limitUSD: e.target.value })} /></Field>
          <Field label="What it should know about the company" optional><textarea maxLength={1000} rows={3} className="input" placeholder="What you sell, to whom, and where you want to go" value={form.about} onChange={(e) => set({ about: e.target.value })} /></Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[13px] text-ink-3">ID, phone and bank numbers, email addresses and passwords are taken out before a text goes to Claude, and the clients and projects in the ERP become codes. Other names stay in the text.</p>
          <button disabled={busy} className="btn-primary">Save</button>
        </div>
      </form>
    </Card>
  );
}
