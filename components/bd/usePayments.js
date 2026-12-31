'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Trash2, Undo2 } from 'lucide-react';
import { clientPaymentsAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { IconButton } from '../ui';

// `project` has its type, rate and currency; `milestones` are the ones of its plan.
function StageForm({ stage, project, milestones, onClose, onSave }) {
  const hourly = project.type === 'hourly';
  return (
    <RecordForm
      title={stage._id ? 'Edit payment' : 'Add a payment'}
      submitLabel={stage._id ? 'Save changes' : 'Add payment'}
      initial={{ title: stage.title || '', about: stage.about || '', amount: stage.amount ?? '', hours: stage.hours ?? '', milestone: stage.milestone?._id || stage.milestone || '', due: stage.milestone ? '' : stage.due || '' }}
      derive={(patch, form) => {
        if (patch.milestone && !form.title) return { title: milestones.find((m) => m._id === patch.milestone)?.title || '' };
        if (patch.hours !== undefined && project.hourlyRate) return { amount: Math.round(Number(patch.hours || 0) * project.hourlyRate * 100) / 100 };
        return {};
      }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        milestones.length > 0 && { name: 'milestone', label: 'Paid when this is reached', wide: true, options: [['', 'Not tied to a milestone'], ...milestones.map((m) => [m._id, `${m.title}, ${dayText(m.due)}`])], hint: 'You are told as soon as the project manager ticks it' },
        { name: 'title', label: 'What the client pays for', required: true, wide: true, maxLength: 200, placeholder: hourly ? 'Hours of 1 to 7 December' : 'Homepage design' },
        hourly && { name: 'hours', label: 'Hours', type: 'number', optional: true },
        { name: 'amount', label: `Amount in ${project.currency}`, type: 'number', required: true },
        !form.milestone && { name: 'due', label: 'Expected on', type: 'date', optional: true, hint: 'Without a milestone you decide yourself when to ask' },
        { name: 'about', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
      ].filter(Boolean) }]}
    />
  );
}

export const paymentWhen = (s) => {
  if (s.state === 'paid') return s.paidOn ? `Paid ${dayText(s.paidOn)}` : 'Paid';
  if (s.state === 'clearing') return s.clearsOn ? `Available about ${dayText(s.clearsOn)}` : `Client paid ${dayText(s.paidOn)}`;
  if (s.state === 'requested') return `Asked ${dayText(s.requestedOn)}, expected by ${dayText(s.expectedOn)}`;
  if (s.state === 'ready') return `Finished ${dayText(s.readyOn)}`;
  return s.due ? `Finished by ${dayText(s.due)}` : 'No date yet';
};

const HOW = {
  direct: 'Accounts gets a draft invoice to send.',
  upwork: 'Submit the work on Upwork, then press this. The client has 14 days to answer there.',
  fiverr: 'Deliver the order on Fiverr, then press this. The client has up to 8 days to accept it.',
};

// The buttons of a client payment, and the forms behind them. BD asks for the money, Accounts confirms it.
export function usePayments({ today, busy, run, asks = false, confirms = false, project, milestones = [] }) {
  const confirm = useConfirm();
  const [form, setForm] = useState(null); // { kind, stage }
  const close = () => setForm(null);
  const stage = form?.stage;

  const ask = async (s) => {
    const early = s.state === 'planned';
    const direct = s.project.platform === 'direct';
    const how = HOW[s.project.platform] || 'Ask the client, then press this.';
    if (await confirm({ title: early ? 'Ask before the work is finished?' : `Ask for ${formatMoney(s.amount, s.currency)}?`, body: early ? `${s.milestone?.title || s.title} is not marked as finished. ${how}` : how, action: direct ? 'Prepare the invoice' : 'I asked the client', danger: false })) run(() => clientPaymentsAPI.request(s._id, early), direct ? 'Accounts has the draft invoice' : 'Marked as asked');
  };
  const remove = async (s) => {
    if (await confirm({ title: `Delete the payment for ${s.title}?`, body: 'The milestone stays on the project.' })) run(() => clientPaymentsAPI.delete(s._id), 'Deleted');
  };
  const undoPaid = async (s) => {
    if (await confirm({ title: 'The client has not paid?', body: 'The payment goes back to the ones that were asked for.', action: 'Take it back' })) run(() => clientPaymentsAPI.undoPaid(s._id), 'Taken back');
  };

  const actions = (s) => {
    const direct = s.project.platform === 'direct';
    const hourly = s.project.type === 'hourly';
    const open = ['planned', 'ready'].includes(s.state);
    return (
      <>
        {asks && s.state === 'ready' && !(hourly && !direct) && <button type="button" disabled={busy} onClick={() => ask(s)} className="btn-primary btn-sm">Ask for payment</button>}
        {asks && !direct && (s.state === 'requested' || (hourly && open)) && <button type="button" onClick={() => setForm({ kind: 'paid', stage: s })} className="btn-secondary btn-sm">Client paid</button>}
        {asks && s.state === 'planned' && !(hourly && !direct) && <button type="button" disabled={busy} onClick={() => ask(s)} className="btn-quiet btn-sm">Ask early</button>}
        {asks && s.state === 'requested' && <button type="button" onClick={() => setForm({ kind: 'remind', stage: s })} className="btn-quiet btn-sm">Log a reminder</button>}
        {confirms && s.state === 'clearing' && <button type="button" onClick={() => setForm({ kind: 'confirm', stage: s })} className="btn-primary btn-sm">Confirm</button>}
        {confirms && s.invoice && s.state === 'requested' && <Link href={`/accounts?tab=invoices&open=${s.invoice._id}`} className="btn-secondary btn-sm">Open invoice</Link>}
        {asks && s.state === 'requested' && <IconButton icon={Undo2} label="Not asked after all" disabled={busy} onClick={() => run(() => clientPaymentsAPI.undoRequest(s._id), 'Taken back')} />}
        {s.state === 'clearing' && <IconButton icon={Undo2} label="Not paid after all" disabled={busy} onClick={() => undoPaid(s)} />}
        {asks && open && <><IconButton icon={Pencil} label={`Edit the payment for ${s.title}`} onClick={() => setForm({ kind: 'edit', stage: s })} /><IconButton icon={Trash2} label={`Delete the payment for ${s.title}`} disabled={busy} onClick={() => remove(s)} /></>}
      </>
    );
  };

  const forms = (
    <>
      {form?.kind === 'edit' && <StageForm stage={stage} project={project} milestones={milestones} onClose={close} onSave={(f) => run(() => (stage._id ? clientPaymentsAPI.update(stage._id, f) : clientPaymentsAPI.create({ ...f, project: project._id, ...(stage.week && { week: stage.week }) })), 'Saved')} />}
      {form?.kind === 'remind' && <RecordForm title="Log a reminder" description={stage.title} initial={{ note: '' }} onClose={close} onSave={(f) => run(() => clientPaymentsAPI.remind(stage._id, f.note), 'Saved')} sections={[{ fields: [{ name: 'note', label: 'What the client said', type: 'textarea', required: true, wide: true, maxLength: 300 }] }]} />}
      {form?.kind === 'paid' && <RecordForm title="The client paid" description={`${formatMoney(stage.amount, stage.currency)} for ${stage.title}`} submitLabel="Tell Accounts" initial={{ day: today }} onClose={close} onSave={(f) => run(() => clientPaymentsAPI.paid(stage._id, f), 'Accounts confirms it when the money is available')} sections={[{ fields: [{ name: 'day', label: 'Paid on', type: 'date', required: true, max: today }] }]} />}
      {form?.kind === 'confirm' && (
        <RecordForm
          title="Confirm the payment"
          description={`${formatMoney(stage.amount, stage.currency)} for ${stage.title}, ${stage.project.name}`}
          submitLabel="The money is there"
          initial={{ day: today, feeAmount: Math.round((stage.payment.amount - stage.payment.netAmount) * 100) / 100 }}
          onClose={close}
          onSave={(f) => run(() => clientPaymentsAPI.confirm(stage._id, f), 'Confirmed. It counts as income now')}
          summary={(f) => <p className="text-ink-2">You receive <span className="font-medium text-ink">{formatMoney(stage.amount - Number(f.feeAmount || 0), stage.currency)}</span></p>}
          sections={[{ fields: [{ name: 'day', label: 'Arrived on', type: 'date', required: true, max: today }, { name: 'feeAmount', label: 'Platform fee', type: 'number', required: true, max: stage.amount }] }]}
        />
      )}
    </>
  );
  return { actions, forms, add: (start = {}) => setForm({ kind: 'edit', stage: start }) };
}
