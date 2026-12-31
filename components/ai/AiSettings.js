'use client';

import { useState } from 'react';
import { forgetAi } from '../../hooks/useAi';
import { aiAPI } from '../../lib/api';
import { Field } from '../RecordForm';
import { Card } from '../ui';

const SWITCHES = [
  ['ask', 'Ask AI', 'Questions about any page. It only reads what that person can open themselves'],
  ['text', 'Texts in forms', 'Notes, bug reports, updates, job descriptions and other longer texts'],
  ['fill', 'Fill in from a text', 'Reads a pasted email or note into the fields of a form'],
  ['document', 'Documents', 'Write, change and check letters, contracts and proposals'],
  ['email', 'Emails', 'Write and answer emails, and ask about the email that is open'],
  ['request', 'Requests', 'Requests to HR, reports, and the answers to them'],
  ['analysis', 'Company analysis', 'Only for the Super Admin and the Operations Manager'],
  ['weekly', 'A new analysis every Monday', 'You get a notification when it is ready'],
];
export const MODELS = { 'claude-haiku-5-5': 'Claude Haiku 5.5', 'claude-sonnet-5-6': 'Claude Sonnet 5.6', 'claude-opus-5-6': 'Claude Opus 5.6' };
const NOTES = { 'claude-haiku-5-5': 'fastest, cheapest', 'claude-sonnet-5-6': 'better', 'claude-opus-5-6': 'best' };

export default function AiSettings({ settings, prices, standard, busy, run }) {
  const [form, setForm] = useState({ ...settings, quick: settings.quick || standard.quick, deep: settings.deep || standard.deep });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const save = (e) => {
    e.preventDefault();
    // The standard one is saved as empty, so it follows when a better one becomes the standard.
    const model = (key) => (form[key] === standard[key] ? '' : form[key]);
    run(async () => { await aiAPI.settings({ ...form, quick: model('quick'), deep: model('deep'), limitUSD: Number(form.limitUSD), perHour: Number(form.perHour) }); forgetAi(); }, 'Saved');
  };
  const check = (key, label, about, off = false) => (
    <label key={key} className={`flex cursor-pointer items-start gap-3 ${off ? 'opacity-60' : ''}`}>
      <input type="checkbox" className="mt-1" disabled={off} checked={!!form[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span><span className="block font-medium">{label}</span><span className="block text-[13px] text-ink-3">{about}</span></span>
    </label>
  );
  // Twice as expensive says more to people than a price for a million tokens.
  const times = (m) => { const t = Math.round(prices[m][1] / prices['claude-haiku-5-5'][1]); return t > 1 ? `, costs ${t} times as much` : ''; };
  const choose = (key, label, hint) => (
    <Field label={label} hint={hint}>
      <select className="input" value={form[key]} onChange={(e) => set({ [key]: e.target.value })}>
        {Object.entries(MODELS).filter(([m]) => prices[m]).map(([m, name]) => <option key={m} value={m}>{name}: {NOTES[m]}{times(m)}</option>)}
        {!MODELS[form[key]] && <option value={form[key]}>{form[key]}</option>}
      </select>
    </Field>
  );
  return (
    <form onSubmit={save} className="space-y-6">
      <Card title="Cost">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stop at, in dollars a month" hint="You are told at 80% and when it stops"><input type="number" required min={1} max={1000} step={1} className="input" value={form.limitUSD} onChange={(e) => set({ limitUSD: e.target.value })} /></Field>
          <Field label="Questions one person can ask in an hour"><input type="number" required min={5} max={500} step={1} className="input" value={form.perHour} onChange={(e) => set({ perHour: e.target.value })} /></Field>
          {choose('quick', 'For questions, texts and forms')}
          {choose('deep', 'For the company analysis')}
        </div>
      </Card>
      <Card title="What it may be used for">
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{SWITCHES.map(([key, label, about]) => check(key, label, about, key === 'weekly' && !form.analysis))}</div>
      </Card>
      <Card title="What it gets to know">
        <div className="space-y-5">
          {check('salaries', 'Salaries may go to the AI', 'Off: documents, pages and lists with a salary stay in the ERP. On: only for people who may see salaries')}
          <Field label="About the company" optional><textarea maxLength={1000} rows={3} className="input" placeholder="What you sell, to whom, and where you want to go" value={form.about} onChange={(e) => set({ about: e.target.value })} /></Field>
          <p className="max-w-2xl text-[13px] text-ink-3">ID, phone and bank numbers, email addresses and passwords are taken out before anything goes to Claude, and the clients and projects in the ERP become codes. Other names, such as those of employees, stay in the text.</p>
        </div>
      </Card>
      <div className="flex justify-end"><button disabled={busy} className="btn-primary">Save</button></div>
    </form>
  );
}
