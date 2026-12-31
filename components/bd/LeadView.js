'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { leadsAPI } from '../../lib/api';
import { ALL_SOURCES, LEAD_STATUSES, LEAD_TONES, LOST, MONEY_UNITS, OPEN_STATUSES, inDays, isOpen } from '../../lib/bd';
import { formatMoney } from '../../lib/currency';
import { dayText } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, PageHeader } from '../ui';
import HandoverForm from './HandoverForm';
import LeadForm from './LeadForm';

const Fact = ({ label, children }) => (children ? <div className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div> : null);
const Out = ({ href, children }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer" className="link">{children}</a> : null);

export default function LeadView({ lead, data, busy, run }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const close = () => setForm(null);
  const open = isOpen(lead);
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${lead.clientName}?`, body: 'The notes go with it. The proposal stays in the daily log.' }))) return;
    if (await run(() => leadsAPI.delete(lead._id), 'Deleted')) router.push('/bd?tab=leads');
  };
  const notes = [...lead.notes].reverse();
  return (
    <>
      {form === 'edit' && <LeadForm lead={lead} data={data} onClose={close} onSave={(f) => run(() => leadsAPI.update(lead._id, f), 'Saved')} />}
      {form === 'handover' && <HandoverForm lead={lead} data={data} onClose={close} onSave={(f) => run(() => leadsAPI.handOver(lead._id, f), 'Handed over. The project manager has been told')} />}
      {form === 'note' && (
        <RecordForm
          title={`Follow up with ${lead.clientName}`}
          submitLabel="Save"
          initial={{ text: '', status: lead.status === 'new' ? 'engaging' : lead.status, followUpOn: inDays(data.today, data.followUpDays), meetingOn: lead.meetingOn || '', met: lead.met }}
          onClose={close}
          onSave={(f) => run(() => leadsAPI.note(lead._id, f), 'Saved')}
          sections={(f) => [{ fields: [
            { name: 'text', label: 'What was said', type: 'textarea', required: true, wide: true, maxLength: 2000 },
            { name: 'status', label: 'Where it stands', options: OPEN_STATUSES },
            { name: 'followUpOn', label: 'Follow up again on', type: 'date', required: true, min: data.today },
            f.status === 'meeting' && { name: 'meetingOn', label: 'Meeting on', type: 'date', required: true },
            { name: 'met', wide: true, render: (x, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={x.met} onChange={(e) => set({ met: e.target.checked })} /> We had a meeting with them</label> },
          ] }]}
        />
      )}
      {form === 'won' && (
        <RecordForm
          title={`${lead.clientName} said yes`}
          submitLabel="Mark as won"
          initial={{ value: lead.value ?? '', currency: lead.currency, note: '' }}
          onClose={close}
          onSave={(f) => run(() => leadsAPI.won(lead._id, f), data.manages ? 'Won. Now hand the project over' : 'Won. The BD Manager hands the project over')}
          sections={[{ fields: [
            { name: 'value', label: 'What it is worth', type: 'number', required: true, hint: 'The price, or your estimate for hourly work' },
            { name: 'currency', label: 'Currency', options: MONEY_UNITS },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          ] }]}
        />
      )}
      {form === 'dead' && (
        <RecordForm
          title={`${lead.clientName} did not work out`}
          submitLabel="Mark as dead"
          initial={{ lostWhy: '', note: '' }}
          onClose={close}
          onSave={(f) => run(() => leadsAPI.dead(lead._id, f), 'Saved')}
          sections={[{ fields: [
            { name: 'lostWhy', label: 'Why', required: true, wide: true, options: [['', 'Choose'], ...LOST] },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
          ] }]}
        />
      )}
      <PageHeader
        title={lead.clientName}
        description={lead.title || undefined}
        back={{ href: '/bd?tab=leads', label: 'Leads' }}
        actions={(
          <>
            {data.manages && !lead.project && <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={remove} />}
            <IconButton icon={Pencil} label="Edit" onClick={() => setForm('edit')} />
            {open && <button type="button" onClick={() => setForm('dead')} className="btn-secondary">Dead</button>}
            {open && <button type="button" onClick={() => setForm('won')} className="btn-secondary">Won</button>}
            {open && <button type="button" onClick={() => setForm('note')} className="btn-primary">Log a follow-up</button>}
            {!open && !lead.project && <button type="button" disabled={busy} onClick={() => run(() => leadsAPI.reopen(lead._id), 'Open again')} className="btn-secondary">Open again</button>}
            {lead.status === 'won' && !lead.project && data.manages && <button type="button" onClick={() => setForm('handover')} className="btn-primary">Hand over the project</button>}
          </>
        )}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Badge tone={LEAD_TONES[lead.status]} dot>{labelOf(LEAD_STATUSES, lead.status)}</Badge>
            {open && lead.followUpOn && <span className={lead.followUpOn < data.today ? 'text-bad' : 'text-ink-2'}>Follow up on {dayText(lead.followUpOn)}</span>}
            {lead.status === 'won' && !lead.project && <span className="text-ink-2">Waiting to be handed over</span>}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Fact label="Won by">{lead.status === 'won' && (lead.bd?.name || lead.bdName)}</Fact>
            <Fact label="Handled by">{lead.status !== 'won' && (lead.bd?.name || lead.bdName)}</Fact>
            <Fact label="Worth">{lead.value ? formatMoney(lead.value, lead.currency) : null}</Fact>
            <Fact label="Project">{lead.project && <Link href={`/bd?tab=payments&project=${lead.project._id}`} className="link">{lead.project.name}</Link>}</Fact>
            <Fact label="Why it is dead">{lead.lostWhy && labelOf(LOST, lead.lostWhy)}</Fact>
            <Fact label="Came from">{labelOf(ALL_SOURCES, lead.source)}</Fact>
            <Fact label="Profile">{lead.profile}</Fact>
            <Fact label="Niche">{lead.niche}</Fact>
            <Fact label="Country">{lead.country}</Fact>
            <Fact label="Client's budget">{lead.clientBudget}</Fact>
            <Fact label="What we offered">{lead.offer}</Fact>
            <Fact label="Proposal sent">{dayText(lead.proposalSentOn)}</Fact>
            <Fact label="Answered">{dayText(lead.repliedOn)}</Fact>
            <Fact label="Meeting">{lead.meetingOn ? `${dayText(lead.meetingOn)}${lead.met ? ', held' : ''}` : lead.met ? 'Held' : null}</Fact>
            <Fact label="Last contact">{dayText(lead.lastContactOn)}</Fact>
            <Fact label="Links">{(lead.link || lead.scopeLink) && <span className="flex flex-wrap gap-x-4"><Out href={lead.link}>Job or proposal</Out><Out href={lead.scopeLink}>Scope</Out></span>}</Fact>
          </dl>
        </Card>
        <Card title="Notes" flush>
          {notes.length ? (
            <ol className="divide-y divide-line border-t border-line">
              {notes.map((n) => <li key={n._id} className="px-5 py-3"><p className="whitespace-pre-wrap break-words">{n.text}</p><p className="mt-0.5 text-[13px] text-ink-3">{[dayText(n.day), n.by?.name || n.byName].filter(Boolean).join(', ')}</p></li>)}
            </ol>
          ) : <Empty title="No notes yet">Log each follow-up, so everybody knows what was said last.</Empty>}
        </Card>
      </div>
    </>
  );
}
