'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus, Sparkles, X } from 'lucide-react';
import { deliveryAPI, leadsAPI } from '../../../../lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { useRecords } from '../../../../hooks/useRecords';
import { takeHandOver } from '../../../../lib/ai';
import { MONEY_UNITS, SOURCES, inDays, teamOf } from '../../../../lib/bd';
import { formatMoney } from '../../../../lib/currency';
import { projectLink, toLines, toLinks } from '../../../../lib/delivery';
import { errorText } from '../../../../lib/people';
import { PLATFORMS, PRIORITIES, PROJECT_TYPES } from '../../../../lib/projects';
import { canManageProjects } from '../../../../lib/roles';
import FillForm, { canFill } from '../../../../components/ai/FillForm';
import { FieldGrid } from '../../../../components/RecordForm';
import { useAi } from '../../../../hooks/useAi';
import { Card, IconButton, LoadError, PageHeader, PageLoading } from '../../../../components/ui';

const cents = (n) => Math.round(n * 100) / 100;
const sumOf = (rows) => cents(rows.reduce((s, m) => s + Number(m.amount || 0), 0));
const HINTS = {
  upwork: 'Upwork takes its fee, and holds each payment for 5 days after the client approves it',
  fiverr: 'Fiverr takes its fee, and holds the money for up to 14 days after the client accepts',
  direct: 'Asking for a payment prepares an invoice that Accounts sends',
};
const daysBetween = (from, to) => Math.max(0, Math.round((new Date(to) - new Date(from)) / 86400000));

function MilestoneRows({ form, set, plans }) {
  const rows = form.milestones;
  const fixed = form.type === 'fixed';
  const change = (i, patch) => set({ milestones: rows.map((m, n) => (n === i ? { ...m, ...patch } : m)) });
  // The usual milestones of such a project, spread between the start and the deadline.
  const fill = (key) => {
    const plan = plans.find((p) => p.key === key);
    const start = form.startDate;
    const days = daysBetween(start, form.deadline || inDays(start, 30));
    set({ from: key, ...(plan && { milestones: plan.milestones.map((m) => ({ title: m.title, due: inDays(start, Math.round(days * m.at)), amount: '' })) }) });
  };
  const split = () => {
    const each = Math.floor((Number(form.price) / rows.length) * 100) / 100;
    set({ milestones: rows.map((m, i) => ({ ...m, amount: String(i === rows.length - 1 ? cents(Number(form.price) - each * (rows.length - 1)) : each) })) });
  };
  const sum = sumOf(rows);
  return (
    <div className="space-y-4">
      <FieldGrid form={form} set={(patch) => fill(patch.from)} fields={[{ name: 'from', label: 'Start from', wide: true, options: [['', 'My own milestones'], ...plans.map((p) => [p.key, `${p.label}: the usual milestones`])], hint: 'The usual ones come with their tasks and a launch checklist, so the project manager can start at once' }]} />
      <div className="space-y-3">
        {rows.map((m, i) => (
          <div key={i} className={`grid grid-cols-2 gap-2 rounded-lg border border-line p-3 ${fixed ? 'sm:grid-cols-[1fr_8rem_10rem_auto]' : 'sm:grid-cols-[1fr_10rem_auto]'}`}>
            <input className="input col-span-2 sm:col-span-1" aria-label={`Milestone ${i + 1}`} placeholder="Milestone, such as Design approved" required maxLength={200} value={m.title} onChange={(e) => change(i, { title: e.target.value })} />
            {fixed && <input className="input" type="number" min="0" step="any" inputMode="decimal" aria-label={`Payment for milestone ${i + 1}`} placeholder="Payment" value={m.amount} onChange={(e) => change(i, { amount: e.target.value })} />}
            <input className="input" type="date" aria-label={`Date of milestone ${i + 1}`} required value={m.due} onChange={(e) => change(i, { due: e.target.value })} />
            <IconButton icon={X} label={`Remove milestone ${i + 1}`} onClick={() => set({ milestones: rows.filter((_, n) => n !== i) })} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => set({ milestones: [...rows, { title: '', amount: '', due: '' }] })} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add milestone</button>
        {fixed && rows.length > 1 && Number(form.price) > 0 && <button type="button" onClick={split} className="btn-quiet btn-sm">Split the price evenly</button>}
      </div>
      {fixed && Number(form.price) > 0 && sum !== cents(Number(form.price)) && <p className="text-[13px] text-bad">The payments add up to {formatMoney(sum, form.currency)}, the price is {formatMoney(form.price, form.currency)}.</p>}
      {fixed && <p className="text-[13px] text-ink-3">Leave the payment empty when the client does not pay at that point.</p>}
    </div>
  );
}

// What the project manager will ask for when it is left out. The backend looks for the same things.
const missing = (form) => [
  [form.manager, 'who runs it'], [form.included.trim(), 'what is included'], [form.excluded.trim(), 'what is not included'], [form.milestones.some((m) => m.title && m.due), 'the milestones'],
  [form.deadline, 'the deadline'], [form.channel.trim(), 'where to talk to the client'], [form.access.trim(), 'who has the logins'],
].flatMap(([there, name]) => (there ? [] : [name]));

// The handover. BD fills it in after winning a client, now or in parts, and the project manager reviews it.
function Sheet({ data }) {
  const router = useRouter();
  const { user } = useAuth();
  const { lead, managers, people, plans, fees, today } = data;
  const manages = canManageProjects(user);
  const [saving, setSaving] = useState(false);
  const ai = useAi();
  const [filling, setFilling] = useState(false);
  // Each BD team has its own platform. Upwork clients can also come directly, so there somebody chooses.
  const platform = !lead || lead.source === 'proposal' && teamOf(lead) === 'upwork' || lead.source === 'invite' ? 'upwork' : { fiverr: 'fiverr', outreach: 'direct' }[teamOf(lead)] || '';
  const [form, setForm] = useState({
    name: '', clientName: lead?.clientName || '', clientEmail: lead?.prospect?.email || '', platform, type: 'fixed', price: lead?.value || '', value: lead?.value || '', currency: lead?.currency || 'USD', serviceFeePercent: String(fees[platform] || 0), taxPercent: '0',
    startDate: today, deadline: '', priority: 'medium', manager: managers.length === 1 ? managers[0]._id : '', bd: '', source: 'returning', tags: '',
    overview: '', included: '', excluded: '', website: '', channel: '', technology: '', access: '', notes: '', links: lead?.scopeLink ? `Scope ${lead.scopeLink}` : '',
    from: '', milestones: [{ title: 'Full payment', amount: lead?.value || '', due: '' }],
    ...lead?.draft,
  });
  const set = (patch) => setForm((f) => {
    const next = { ...f, ...patch };
    if (patch.platform !== undefined) Object.assign(next, { serviceFeePercent: String(fees[patch.platform] || 0), ...(!lead && { currency: fees[patch.platform] ? 'USD' : 'PKR' }) });
    // With one milestone it is the whole price, on the last day.
    if (next.milestones.length === 1 && !patch.milestones) {
      const only = next.milestones[0];
      next.milestones = [{ ...only, ...(patch.price !== undefined && { amount: patch.price }), ...(patch.deadline && (!only.due || only.due === f.deadline) && { due: patch.deadline }) }];
    }
    if (patch.type === 'hourly') next.milestones = next.milestones.filter((m) => m.title !== 'Full payment');
    if (patch.type === 'fixed' && !next.milestones.length) next.milestones = [{ title: 'Full payment', amount: next.price, due: next.deadline }];
    return next;
  });
  const later = async () => {
    setSaving(true);
    try {
      await leadsAPI.saveDraft(lead._id, form);
      toast.success('Saved. Continue under Handovers');
      router.push('/bd?tab=handovers');
    } catch (err) {
      toast.error(errorText(err, 'Could not save it'));
      setSaving(false);
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { included, excluded, links, tags, ...rest } = form;
      const res = await deliveryAPI.create({ ...rest, lead: lead?._id, included: toLines(included), excluded: toLines(excluded), links: toLinks(links), tags: tags.split(',').map((t) => t.trim()).filter(Boolean) });
      toast.success(form.manager ? 'Handed over. The project manager has been asked to review it' : 'Handed over. Operations chooses a project manager');
      router.push(projectLink(res.data.data._id));
    } catch (err) {
      toast.error(errorText(err, 'Could not hand it over'));
      setSaving(false);
    }
  };
  const [prepared, setPrepared] = useState('');
  useEffect(() => {
    const text = takeHandOver();
    if (text) { setPrepared(text); setFilling(true); }
  }, []);
  // Every field on the page, for the AI that reads a job post or a chat into them.
  const shown = useRef([]);
  shown.current = [];
  const grid = (fields) => { shown.current.push(...fields.filter(Boolean)); return <FieldGrid form={form} set={set} fields={fields} />; };
  const back = lead ? { href: `/bd?tab=leads&open=${lead._id}`, label: lead.clientName } : { href: '/delivery?tab=projects', label: 'Projects' };
  const hourly = form.type === 'hourly';
  const gaps = missing(form);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={lead ? `Hand over ${lead.clientName}` : manages ? 'New project' : 'Hand over a project'} description="The project manager starts from what you write here, and you both follow the same project" back={back} actions={ai?.fill && !filling && <button type="button" onClick={() => setFilling(true)} className="btn-secondary"><Sparkles size={16} strokeWidth={1.75} className="text-brand" /> Fill in from a text</button>} />
      {filling && <div className="mb-6"><FillForm key={prepared} start={prepared} title="New project for a client" fields={() => canFill(shown.current)} form={form} set={set} onClose={() => setFilling(false)} /></div>}
      <form onSubmit={submit} className="space-y-6">
        <Card title="Project">
          {grid([
            { name: 'name', label: 'Project name', required: true, wide: true, maxLength: 100, placeholder: 'Clinic booking app' },
            !lead && { name: 'clientName', label: "Client's name", required: true, maxLength: 120 },
            { name: 'platform', label: 'Where it came from', required: true, options: [...(form.platform ? [] : [['', 'Choose']]), ...PLATFORMS], hint: HINTS[form.platform] },
            { name: 'type', label: 'How it is billed', options: PROJECT_TYPES, hint: hourly ? 'Each week the logged hours are offered to you as a payment' : undefined },
            { name: 'price', label: hourly ? 'Rate for an hour' : 'Total price', type: 'number', required: true },
            { name: 'currency', label: 'Currency', options: MONEY_UNITS },
            hourly && { name: 'value', label: 'What it could be worth', type: 'number', optional: true, hint: 'Your estimate, for the monthly figures' },
            { name: 'startDate', label: 'Starts', type: 'date', required: true },
            { name: 'deadline', label: 'Deadline', type: 'date', optional: true, min: form.startDate },
            { name: 'manager', label: 'Project manager', options: [['', 'Operations chooses'], ...managers.map((m) => [m._id, m.name])], hint: 'They never see the price or the payments' },
            !lead && people.length > 0 && { name: 'bd', label: 'Won by', options: [['', user.role === 'bd_manager' ? 'Me' : 'Nobody in BD'], ...people.filter((p) => p._id !== user._id).map((p) => [p._id, p.name])] },
            !lead && user.role?.startsWith('bd') && { name: 'source', label: 'How the client came', options: SOURCES },
          ])}
        </Card>
        <Card title="Milestones and payments" description={hourly ? 'Milestones are optional for hourly work' : 'You are told to ask for a payment as soon as its milestone is reached'}>
          <MilestoneRows form={form} set={set} plans={plans} />
        </Card>
        <Card title="Brief">
          {grid([
            { name: 'overview', label: 'What the client needs', type: 'textarea', rows: 4, required: true, wide: true, maxLength: 6000 },
            { name: 'included', label: 'What is included', type: 'textarea', rows: 5, optional: true, wide: true, hint: 'One page or feature on each line' },
            { name: 'excluded', label: 'What is not included', type: 'textarea', optional: true, wide: true, hint: 'One on each line. It prevents arguments later' },
            { name: 'channel', label: 'Where to talk to the client', wide: true, optional: true, maxLength: 120, placeholder: 'Upwork, WhatsApp, email' },
            { name: 'access', label: 'Who has the logins', wide: true, optional: true, maxLength: 300, hint: 'Say who to ask. Never write passwords here' },
            { name: 'links', label: 'Links', type: 'textarea', wide: true, optional: true, hint: 'One on each line, such as: Figma https://…' },
          ])}
          <details className="mt-5">
            <summary className="link cursor-pointer">More details</summary>
            <div className="mt-4">
              {grid([
                { name: 'clientEmail', label: "Client's email", type: 'email', optional: true, maxLength: 120 },
                { name: 'website', label: 'Website', optional: true, maxLength: 300 },
                { name: 'technology', label: 'Technology', optional: true, maxLength: 120, placeholder: 'WordPress, Shopify, Next.js' },
                { name: 'notes', label: 'Notes for the team', type: 'textarea', wide: true, optional: true, maxLength: 3000, placeholder: 'What the client is like, what was promised in calls' },
                { name: 'priority', label: 'Priority', options: PRIORITIES },
                { name: 'serviceFeePercent', label: 'Platform fee, %', type: 'number', max: 100, hint: 'Filled in from the platform' },
                manages && { name: 'taxPercent', label: 'Tax, %', type: 'number', max: 100 },
                manages && { name: 'tags', label: 'Tags', optional: true, hint: 'Separate with commas' },
              ])}
            </div>
          </details>
        </Card>
        {gaps.length > 0 && <p className="text-ink-2"><span className="font-medium text-ink">Still missing:</span> {gaps.join(', ')}. You can hand it over without, but the project manager will ask.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Link href={back.href} className="btn-quiet">Cancel</Link>
          {lead?.status === 'won' && <button type="button" disabled={saving} onClick={later} className="btn-secondary">Save for later</button>}
          <button disabled={saving} className="btn-primary">{saving ? 'Saving…' : lead || !manages ? 'Hand over' : 'Create project'}</button>
        </div>
      </form>
    </div>
  );
}

function NewProject() {
  const lead = useSearchParams().get('lead');
  const { data, failed, load } = useRecords(() => deliveryAPI.newProject(lead));
  if (failed) return <LoadError what="the form. The client may already be handed over" onRetry={load} />;
  if (!data) return <PageLoading />;
  return <Sheet data={data} />;
}

export default function NewProjectPage() {
  return <Suspense fallback={<PageLoading />}><NewProject /></Suspense>;
}
