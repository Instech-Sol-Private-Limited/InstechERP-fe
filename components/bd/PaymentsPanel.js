'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { clientPaymentsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { PAYMENT_STATES } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { plural } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats, Tabs } from '../ui';

function StageForm({ stage, data, onClose, onSave }) {
  const edit = !!stage._id;
  const can = data.projects.filter((p) => p.status !== 'cancelled');
  return (
    <RecordForm
      title={edit ? 'Edit payment' : 'Add a payment'}
      submitLabel={edit ? 'Save changes' : 'Add payment'}
      initial={{ project: stage.project?._id || stage.project || (can.length === 1 ? can[0]._id : ''), title: stage.title || '', about: stage.about || '', amount: stage.amount ?? '', hours: stage.hours ?? '', milestone: stage.milestone?._id || '', due: stage.milestone ? '' : stage.due || '' }}
      derive={(patch, form) => {
        const project = can.find((p) => p._id === (patch.project ?? form.project));
        if (patch.project !== undefined) return { milestone: '' };
        if (patch.milestone && !form.title) return { title: project?.milestones.find((m) => m._id === patch.milestone)?.title || '' };
        if (patch.hours !== undefined && project?.hourlyRate) return { amount: Math.round(Number(patch.hours || 0) * project.hourlyRate * 100) / 100 };
        return {};
      }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => {
        const project = can.find((p) => p._id === form.project);
        return [{ fields: [
          !edit && { name: 'project', label: 'Project', required: true, wide: true, options: [['', 'Choose'], ...can.map((p) => [p._id, p.name])] },
          project?.milestones.length > 0 && { name: 'milestone', label: 'Paid when this is reached', wide: true, options: [['', 'Not tied to a milestone'], ...project.milestones.map((m) => [m._id, `${m.title}, ${dayText(m.due)}`])], hint: 'You are told as soon as the project manager ticks it' },
          { name: 'title', label: 'What the client pays for', required: true, wide: true, maxLength: 200, placeholder: project?.type === 'hourly' ? 'Hours of 1 to 7 December' : 'Homepage design' },
          project?.type === 'hourly' && { name: 'hours', label: 'Hours', type: 'number', optional: true },
          { name: 'amount', label: `Amount${project ? ` in ${project.currency}` : ''}`, type: 'number', required: true },
          !form.milestone && { name: 'due', label: 'Expected on', type: 'date', optional: true, hint: 'Without a milestone you decide yourself when to ask' },
          { name: 'about', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        ].filter(Boolean) }];
      }}
    />
  );
}

const SHOW = { open: (s) => s.state !== 'paid', paid: (s) => s.state === 'paid' };
const when = (s) => {
  if (s.state === 'paid') return s.paidOn ? `Paid ${dayText(s.paidOn)}` : 'Paid';
  if (s.state === 'clearing') return s.clearsOn ? `Available about ${dayText(s.clearsOn)}` : `Client paid ${dayText(s.paidOn)}`;
  if (s.state === 'requested') return `Asked ${dayText(s.requestedOn)}, expected by ${dayText(s.expectedOn)}`;
  if (s.state === 'ready') return `Finished ${dayText(s.readyOn)}`;
  return s.due ? `Finished by ${dayText(s.due)}` : 'No date yet';
};

// BD asks for the money here, and Accounts confirms it: the same page, with other buttons.
export default function PaymentsPanel() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(clientPaymentsAPI.list);
  const [form, setForm] = useState(null); // { kind, stage }
  const [show, setShow] = useState('open');
  if (failed) return <LoadError what="the client payments" onRetry={load} />;
  if (!data) return <PageLoading />;

  const base = pathname === '/accounts' ? '/accounts?tab=clients' : '/bd?tab=payments';
  const chosen = data.projects.find((p) => p._id === params.get('project'));
  const own = data.stages.filter((s) => !chosen || s.project._id === chosen._id);
  // Accounts looks for what it has to confirm first.
  const rows = own.filter(SHOW[show]).sort((a, b) => (data.canAsk ? 0 : (b.state === 'clearing') - (a.state === 'clearing')));
  const sum = (state) => ['USD', 'PKR'].map((c) => [c, own.filter((s) => s.state === state && s.currency === c).reduce((t, s) => t + s.amount, 0)]).filter(([, n]) => n).map(([c, n]) => formatMoney(n, c)).join(' and ') || formatMoney(0);
  const count = (state) => plural(own.filter((s) => s.state === state).length, 'payment');
  const close = () => setForm(null);

  const ask = async (s) => {
    const early = s.state === 'planned';
    const direct = s.project.platform === 'direct';
    const how = direct ? 'Accounts gets a draft invoice to send.' : s.project.platform === 'upwork' ? 'Submit the work on Upwork, then press this. The client has 14 days to answer there.' : 'Ask the client, then press this.';
    if (await confirm({ title: early ? 'Ask before the work is finished?' : `Ask for ${formatMoney(s.amount, s.currency)}?`, body: early ? `${s.milestone?.title || s.title} is not marked as finished. ${how}` : how, action: direct ? 'Prepare the invoice' : 'I asked the client', danger: false })) run(() => clientPaymentsAPI.request(s._id, early), direct ? 'Accounts has the draft invoice' : 'Marked as asked');
  };
  const remove = async (s) => {
    if (await confirm({ title: `Delete ${s.title}?`, body: 'The milestone stays on the project.' })) run(() => clientPaymentsAPI.delete(s._id), 'Deleted');
  };
  const undoPaid = async (s) => {
    if (await confirm({ title: 'The client has not paid?', body: 'The payment goes back to the ones you asked for.', action: 'Take it back' })) run(() => clientPaymentsAPI.undoPaid(s._id), 'Taken back');
  };

  const actions = (s) => {
    const direct = s.project.platform === 'direct';
    const hourly = s.project.type === 'hourly';
    return (
      <>
        {data.canAsk && s.state === 'ready' && <button type="button" disabled={busy} onClick={() => ask(s)} className="btn-primary btn-sm">Ask for payment</button>}
        {data.canAsk && !direct && (s.state === 'requested' || (hourly && ['planned', 'ready'].includes(s.state))) && <button type="button" onClick={() => setForm({ kind: 'paid', stage: s })} className="btn-secondary btn-sm">Client paid</button>}
        {data.canAsk && s.state === 'planned' && !hourly && <button type="button" disabled={busy} onClick={() => ask(s)} className="btn-quiet btn-sm">Ask early</button>}
        {data.canAsk && s.state === 'requested' && <button type="button" onClick={() => setForm({ kind: 'remind', stage: s })} className="btn-quiet btn-sm">Log a reminder</button>}
        {data.canConfirm && s.state === 'clearing' && <button type="button" onClick={() => setForm({ kind: 'confirm', stage: s })} className="btn-primary btn-sm">Confirm</button>}
        {data.canConfirm && s.invoice && s.state === 'requested' && <Link href={`/accounts?tab=invoices&open=${s.invoice._id}`} className="btn-secondary btn-sm">Open invoice</Link>}
        {data.canAsk && s.state === 'requested' && <IconButton icon={Undo2} label="Not asked after all" disabled={busy} onClick={() => run(() => clientPaymentsAPI.undoRequest(s._id), 'Taken back')} />}
        {s.state === 'clearing' && <IconButton icon={Undo2} label="Not paid after all" disabled={busy} onClick={() => undoPaid(s)} />}
        {data.canAsk && ['planned', 'ready'].includes(s.state) && <><IconButton icon={Pencil} label={`Edit ${s.title}`} onClick={() => setForm({ kind: 'edit', stage: s })} /><IconButton icon={Trash2} label={`Delete ${s.title}`} disabled={busy} onClick={() => remove(s)} /></>}
      </>
    );
  };

  return (
    <>
      {form?.kind === 'edit' && <StageForm stage={form.stage} data={data} onClose={close} onSave={(f) => run(() => (form.stage._id ? clientPaymentsAPI.update(form.stage._id, f) : clientPaymentsAPI.create(f)), 'Saved')} />}
      {form?.kind === 'remind' && <RecordForm title="Log a reminder" description={`${form.stage.title}, ${form.stage.project.name}`} initial={{ note: '' }} onClose={close} onSave={(f) => run(() => clientPaymentsAPI.remind(form.stage._id, f.note), 'Saved')} sections={[{ fields: [{ name: 'note', label: 'What the client said', type: 'textarea', required: true, wide: true, maxLength: 500 }] }]} />}
      {form?.kind === 'paid' && <RecordForm title="The client paid" description={`${formatMoney(form.stage.amount, form.stage.currency)} for ${form.stage.title}`} submitLabel="Tell Accounts" initial={{ day: data.today }} onClose={close} onSave={(f) => run(() => clientPaymentsAPI.paid(form.stage._id, f), 'Accounts confirms it when the money is available')} sections={[{ fields: [{ name: 'day', label: 'Paid on', type: 'date', required: true, max: data.today }] }]} />}
      {form?.kind === 'confirm' && (
        <RecordForm
          title="Confirm the payment"
          description={`${formatMoney(form.stage.amount, form.stage.currency)} for ${form.stage.title}, ${form.stage.project.name}`}
          submitLabel="The money is there"
          initial={{ day: data.today, feeAmount: Math.round((form.stage.payment.amount - form.stage.payment.netAmount) * 100) / 100 }}
          onClose={close}
          onSave={(f) => run(() => clientPaymentsAPI.confirm(form.stage._id, f), 'Confirmed. It counts as income now')}
          summary={(f) => <p className="text-ink-2">You receive <span className="font-medium text-ink">{formatMoney(form.stage.amount - Number(f.feeAmount || 0), form.stage.currency)}</span></p>}
          sections={[{ fields: [{ name: 'day', label: 'Arrived on', type: 'date', required: true, max: data.today }, { name: 'feeAmount', label: 'Platform fee', type: 'number', required: true, max: form.stage.amount }] }]}
        />
      )}
      <PageHeader
        title={chosen ? chosen.name : 'Client payments'}
        description={chosen ? [chosen.clientName, chosen.bd?.name && `won by ${chosen.bd.name}`].filter(Boolean).join(', ') : data.canAsk ? 'When a milestone is reached, ask for its payment here' : 'BD asks the client. You confirm that the money arrived'}
        back={chosen && { href: base, label: 'All client payments' }}
        actions={data.canAsk && data.projects.length > 0 && <button type="button" onClick={() => setForm({ kind: 'edit', stage: { project: chosen } })} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Add a payment</button>}
      />
      <div className="space-y-6">
        <Stats>
          <Stat label="Ask the client now" value={sum('ready')} note={count('ready')} />
          <Stat label="Asked, not paid" value={sum('requested')} note={count('requested')} />
          <Stat label="Accounts confirms" value={sum('clearing')} note={count('clearing')} />
          <Stat label="Work not finished" value={sum('planned')} note={count('planned')} />
        </Stats>
        <Tabs label="Which payments" value={show} onChange={setShow} items={[['open', 'Open', own.filter(SHOW.open).length], ['paid', 'Paid', own.filter(SHOW.paid).length]]} />
        <Card flush>
          {data.projects.length > 1 && (
            <div className="border-b border-line p-4">
              <select aria-label="Project" className="input sm:w-72" value={chosen?._id || ''} onChange={(e) => router.push(e.target.value ? `${base}&project=${e.target.value}` : base, { scroll: false })}>
                <option value="">All projects</option>
                {data.projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <DataTable
            label="Client payments"
            rows={rows}
            columns={[
              { label: 'Payment', cell: (s) => <span className="block md:max-w-xs"><span className="font-medium">{s.title}</span><span className="block text-[13px] text-ink-3">{chosen ? s.about : <Link href={`${base}&project=${s.project._id}`} className="hover:underline">{s.project.name}</Link>}</span></span> },
              { label: 'Status', cell: (s) => <Badge tone={PAYMENT_STATES[s.state][1]} dot>{PAYMENT_STATES[s.state][0]}</Badge> },
              { label: 'When', cell: (s) => <span className="block md:max-w-xs"><span className={s.late ? 'text-bad' : ''}>{when(s)}{s.late && ', late'}</span>{s.reminders.length > 0 && s.state === 'requested' && <span className="block text-[13px] text-ink-3">{dayText(s.reminders[s.reminders.length - 1].day)}: {s.reminders[s.reminders.length - 1].note}</span>}{s.invoice && <span className="block text-[13px] text-ink-3">Invoice {s.invoice.number || 'draft'}</span>}</span> },
              { label: 'Amount', right: true, cell: (s) => <span className="whitespace-nowrap font-medium text-ink">{formatMoney(s.amount, s.currency)}</span> },
            ]}
            actions={show === 'open' ? actions : undefined}
            empty={<Empty title={show === 'paid' ? 'Nothing paid yet' : 'Nothing open'}>{show === 'paid' ? undefined : 'Payments come with each project that BD hands over. You can also add one to an older project.'}</Empty>}
          />
        </Card>
      </div>
    </>
  );
}
