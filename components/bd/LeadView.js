'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { leadsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { ALL_SOURCES, LEAD_STATUSES, LEAD_TONES, LOST, MONEY_UNITS, OPEN_STATUSES, handoverLink, inDays, isOpen, teamOf } from '../../lib/bd';
import { BD_TEAMS } from '../../lib/roles';
import { formatMoney } from '../../lib/currency';
import { dayText, projectLink } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, PageHeader } from '../ui';
import NoteForm from '../delivery/NoteForm';
import Contact from './Contact';
import LeadForm from './LeadForm';

const Fact = ({ label, children }) => (children ? <div className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div> : null);
const Out = ({ href, children }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer" className="link">{children}</a> : null);

export default function LeadView({ lead, data, busy, run }) {
  const { user } = useAuth();
  const router = useRouter();
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const close = () => setForm(null);
  const open = isOpen(lead);
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${lead.clientName}?`, body: 'The notes go with it. The proposal or the outreach contact it came from stays.' }))) return;
    if (await run(() => leadsAPI.delete(lead._id), 'Deleted')) router.push('/bd?tab=leads');
  };
  const notes = [...lead.notes].reverse();
  return (
    <>
      {form === 'edit' && <LeadForm lead={lead} data={data} onClose={close} onSave={(f) => run(() => leadsAPI.update(lead._id, f), 'Saved')} />}
      {form === 'ask' && <NoteForm from={{ side: data.manages ? 'bd_manager' : 'bd' }} about={{ lead }} run={run} onClose={close} />}
      {form === 'link' && (
        <RecordForm
          title={`Which project is ${lead.clientName}'s?`}
          description="For a project that is already in the ERP"
          submitLabel="Link it"
          initial={{ project: '' }}
          onClose={close}
          onSave={(f) => run(() => leadsAPI.link(lead._id, f.project), 'Linked')}
          sections={[{ fields: [{ name: 'project', label: 'Project', wide: true, required: true, options: [['', 'Choose'], ...data.projects.map((p) => [p._id, [p.name, p.clientName].filter(Boolean).join(', ')])] }] }]}
        />
      )}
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
          description="Next you hand the project over, now or when you have all the details"
          submitLabel="Mark as won"
          initial={{ value: lead.value || '', currency: lead.currency, note: '' }}
          onClose={close}
          onSave={(f) => run(() => leadsAPI.won(lead._id, f), 'Won. Now hand the project over')}
          sections={[{ fields: [
            { name: 'value', label: 'What it is worth', type: 'number', required: true, hint: 'For hourly work, your estimate' },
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
            {!lead.project && (!data.manages || lead.bd?._id !== user?._id) && <button type="button" onClick={() => setForm('ask')} className="btn-quiet">{data.manages ? `Write to ${lead.bd?.name || 'the BD'}` : 'Ask the BD Manager'}</button>}
            {open && <Link href={`/documents?about=lead&record=${lead._id}`} className="btn-quiet">Write a proposal</Link>}
            {open && user?.role !== 'superadmin' && <Link href={`/meetings?add=1&lead=${lead._id}`} className="btn-quiet">Book the founder</Link>}
            <IconButton icon={Pencil} label="Edit" onClick={() => setForm('edit')} />
            {open && <button type="button" onClick={() => setForm('dead')} className="btn-secondary">Dead</button>}
            {open && <button type="button" onClick={() => setForm('won')} className="btn-secondary">Won</button>}
            {open && <button type="button" onClick={() => setForm('note')} className="btn-primary">Log a follow-up</button>}
            {!open && !lead.project && <button type="button" disabled={busy} onClick={() => run(() => leadsAPI.reopen(lead._id), 'Open again')} className="btn-secondary">Open again</button>}
            {lead.status === 'won' && !lead.project && data.projects.length > 0 && <button type="button" onClick={() => setForm('link')} className="btn-secondary">It is already here</button>}
            {lead.status === 'won' && !lead.project && <Link href={handoverLink(lead._id)} className="btn-primary">{lead.draftOn ? 'Continue the handover' : 'Hand over the project'}</Link>}
          </>
        )}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Badge tone={LEAD_TONES[lead.status]} dot>{labelOf(LEAD_STATUSES, lead.status)}</Badge>
            {open && lead.followUpOn && <span className={lead.followUpOn < data.today ? 'text-bad' : 'text-ink-2'}>Follow up on {dayText(lead.followUpOn)}</span>}
            {lead.status === 'won' && !lead.project && <span className="text-ink-2">Not handed over yet</span>}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Fact label="Won by">{lead.status === 'won' && (lead.bd?.name || lead.bdName)}</Fact>
            <Fact label="Handled by">{lead.status !== 'won' && (lead.bd?.name || lead.bdName)}</Fact>
            <Fact label="Worth">{lead.value ? formatMoney(lead.value, lead.currency) : null}</Fact>
            <Fact label="Project">{lead.project && <Link href={projectLink(lead.project._id)} className="link">{lead.project.name}</Link>}</Fact>
            <Fact label="Why it is dead">{lead.lostWhy && labelOf(LOST, lead.lostWhy)}</Fact>
            <Fact label="Team">{labelOf(BD_TEAMS, teamOf(lead))}</Fact>
            <Fact label="Came from">{labelOf(ALL_SOURCES, lead.source)}</Fact>
            <Fact label="Profile">{lead.profile}</Fact>
            <Fact label="Gig">{lead.gig}</Fact>
            {lead.prospect && <><Fact label="Company">{[lead.prospect.position, lead.prospect.company].filter(Boolean).join(', ')}</Fact><Fact label="Contact"><Contact person={lead.prospect} /></Fact><Fact label="Tries before they said yes">{lead.prospect.touches.length}</Fact></>}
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
