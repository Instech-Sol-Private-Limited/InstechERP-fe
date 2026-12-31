'use client';

import { Plus, X } from 'lucide-react';
import { MONEY_UNITS } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { toLines, toLinks } from '../../lib/delivery';
import { PLATFORMS } from '../../lib/projects';
import RecordForm from '../RecordForm';
import { IconButton } from '../ui';

const sumOf = (payments) => Math.round(payments.reduce((s, p) => s + Number(p.amount || 0), 0) * 100) / 100;

function PaymentRows({ form, set }) {
  const change = (i, patch) => set({ payments: form.payments.map((p, n) => (n === i ? { ...p, ...patch } : p)) });
  return (
    <div className="space-y-3">
      {form.payments.map((p, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_7rem_10rem_auto]">
          <input className="input col-span-2 sm:col-span-1" aria-label={`Milestone ${i + 1}`} placeholder="Milestone, such as Design approved" required maxLength={200} value={p.title} onChange={(e) => change(i, { title: e.target.value })} />
          {form.type === 'fixed' && <input className="input" type="number" min="0.01" step="any" inputMode="decimal" aria-label={`Amount of milestone ${i + 1}`} placeholder="Amount" required value={p.amount} onChange={(e) => change(i, { amount: e.target.value })} />}
          <input className="input" type="date" aria-label={`Date of milestone ${i + 1}`} required value={p.due} onChange={(e) => change(i, { due: e.target.value })} />
          <IconButton icon={X} label={`Remove milestone ${i + 1}`} disabled={form.type === 'fixed' && form.payments.length === 1} onClick={() => set({ payments: form.payments.filter((_, n) => n !== i) })} />
        </div>
      ))}
      <button type="button" onClick={() => set({ payments: [...form.payments, { title: '', amount: '', due: '' }] })} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add milestone</button>
    </div>
  );
}

// A won client becomes a project with its brief and its payments, or is linked to a project that is already here.
export default function HandoverForm({ lead, data, onClose, onSave }) {
  const linked = (form) => form.how === 'link';
  const submit = ({ how, project, links, included, excluded, payments, ...form }) =>
    onSave(how === 'link' ? { project } : { ...form, links: toLinks(links), included: toLines(included), excluded: toLines(excluded), payments: form.type === 'fixed' ? payments : [] });
  return (
    <RecordForm
      title={`Hand over ${lead.clientName}`}
      description="The project manager starts from what you write here"
      submitLabel="Hand over"
      initial={{
        how: 'new', project: '', name: '', platform: lead.source === 'direct' || lead.source === 'referral' ? '' : 'upwork', type: 'fixed', price: lead.value || '', currency: lead.currency, manager: data.managers.length === 1 ? data.managers[0]._id : '',
        startDate: data.today, deadline: '', clientEmail: '', priority: 'medium', overview: '', included: '', excluded: '', website: '', channel: '', access: '', technology: '', links: lead.scopeLink ? `Scope ${lead.scopeLink}` : '', notes: '',
        payments: [{ title: '', amount: lead.value || '', due: '' }],
      }}
      onClose={onClose}
      onSave={submit}
      summary={(form) => !linked(form) && form.type === 'fixed' && sumOf(form.payments) !== Number(form.price || 0) && <p className="text-[13px] text-bad">The payments add up to {formatMoney(sumOf(form.payments), form.currency)}, the price is {formatMoney(form.price, form.currency)}.</p>}
      sections={(form) => [
        { fields: [
          data.projects.length > 0 && { name: 'how', label: 'The project', wide: true, options: [['new', 'Make a new project'], ['link', 'It is already in the ERP']] },
          linked(form) && { name: 'project', label: 'Which project', wide: true, required: true, options: [['', 'Choose'], ...data.projects.map((p) => [p._id, [p.name, p.clientName].filter(Boolean).join(', ')])] },
          ...(linked(form) ? [] : [
            { name: 'name', label: 'Project name', required: true, wide: true, maxLength: 120 },
            { name: 'platform', label: 'Paid through', required: true, options: [['', 'Choose'], ...PLATFORMS], hint: form.platform === 'direct' ? 'Asking for a payment prepares an invoice' : undefined },
            { name: 'manager', label: 'Project manager', options: [['', 'Operations chooses'], ...data.managers.map((m) => [m._id, m.name])] },
            { name: 'type', label: 'Price', options: [['fixed', 'Fixed price'], ['hourly', 'By the hour']] },
            { name: 'price', label: form.type === 'fixed' ? 'Total price' : 'Rate for an hour', type: 'number', required: true },
            { name: 'currency', label: 'Currency', options: MONEY_UNITS },
            { name: 'priority', label: 'Priority', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']] },
            { name: 'startDate', label: 'Starts', type: 'date', required: true },
            { name: 'deadline', label: 'Deadline', type: 'date', optional: true, min: form.startDate },
          ]),
        ].filter(Boolean) },
        ...(linked(form) ? [] : [
          form.type === 'fixed' && { title: 'Milestones the client pays for', fields: [{ name: 'payments', wide: true, render: (f, set) => <PaymentRows form={f} set={set} /> }] },
          { title: 'The brief', fields: [
            { name: 'overview', label: 'What the client needs', type: 'textarea', required: true, wide: true, maxLength: 4000 },
            { name: 'included', label: 'What is included', type: 'textarea', required: true, wide: true, hint: 'One thing on each line' },
            { name: 'excluded', label: 'What is not included', type: 'textarea', optional: true, wide: true, hint: 'What was refused or promised for later. It prevents arguments afterwards' },
            { name: 'website', label: 'Website', optional: true, maxLength: 300 },
            { name: 'clientEmail', label: "Client's email", type: 'email', optional: true, maxLength: 120 },
            { name: 'channel', label: 'Where to talk to the client', optional: true, maxLength: 300 },
            { name: 'technology', label: 'Technology', optional: true, maxLength: 300 },
            { name: 'access', label: 'Who gives access', wide: true, optional: true, maxLength: 1000, hint: 'Say who to ask and where. Never write passwords here' },
            { name: 'links', label: 'Links', type: 'textarea', wide: true, optional: true, hint: 'One on each line, such as: Figma https://…' },
            { name: 'notes', label: 'Anything else', type: 'textarea', wide: true, optional: true, maxLength: 2000, placeholder: 'What the client is like, what was promised in calls' },
          ] },
        ].filter(Boolean)),
      ]}
    />
  );
}
