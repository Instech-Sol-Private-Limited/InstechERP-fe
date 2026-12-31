'use client';

import { useState } from 'react';
import { Printer } from 'lucide-react';
import { deliveryAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { dayText, fromLinks, toLines, toLinks } from '../../lib/delivery';
import { hasFullAccess } from '../../lib/roles';
import { useConfirm } from '../Confirm';
import Printable, { printAs } from '../Printable';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty } from '../ui';
import Brief, { isEmptyBrief } from './Brief';
import PlanItems from './PlanItems';

function BriefForm({ brief, agreed, onClose, onSave }) {
  return (
    <RecordForm
      title="Project brief"
      description="Developers on the project can read this. Never write a password here."
      submitLabel="Save brief"
      initial={{ ...brief, lockDate: brief.lockDate || '', included: brief.included.join('\n'), excluded: brief.excluded.join('\n'), links: fromLinks(brief.links) }}
      onClose={onClose}
      onSave={({ included, excluded, links, ...rest }) => onSave({ ...rest, links: toLinks(links), ...(!agreed && { included: toLines(included), excluded: toLines(excluded) }) })}
      sections={[
        {
          fields: [
            { name: 'overview', label: 'Overview', type: 'textarea', rows: 5, wide: true, maxLength: 6000, placeholder: 'Who the client is, what they want and why' },
            !agreed && { name: 'included', label: 'Included', type: 'textarea', rows: 7, wide: true, hint: 'One page or feature on each line' },
            !agreed && { name: 'excluded', label: 'Not included', type: 'textarea', rows: 4, wide: true, optional: true, hint: 'One on each line. This prevents most arguments later.' },
            { name: 'design', label: 'Design', type: 'textarea', wide: true, optional: true, maxLength: 3000, placeholder: 'Style, colours, websites the client likes' },
            { name: 'notes', label: 'Notes for the team', type: 'textarea', wide: true, optional: true, maxLength: 3000 },
          ],
        },
        {
          title: 'Good to know',
          fields: [
            { name: 'technology', label: 'Technology', optional: true, maxLength: 120, placeholder: 'WordPress, Shopify, Next.js' },
            { name: 'website', label: 'Website', optional: true, maxLength: 300 },
            { name: 'channel', label: 'Where you talk to the client', optional: true, maxLength: 120, placeholder: 'Upwork, WhatsApp, email' },
            { name: 'lockDate', label: 'Locked on', type: 'date', optional: true, hint: 'The day the project was won' },
            { name: 'access', label: 'Who has the logins', wide: true, optional: true, maxLength: 300, placeholder: 'Ask Bilal, they are in the password manager' },
            { name: 'links', label: 'Links', type: 'textarea', wide: true, optional: true, hint: 'One on each line, such as: Drive folder https://…' },
          ],
        },
      ]}
    />
  );
}

export default function BriefView(props) {
  const { id, data, busy, run } = props;
  const { user } = useAuth();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const { plan, project, can } = data;
  const empty = isEmptyBrief(plan.brief);
  const missing = plan.materials.filter((m) => !m.doneOn);
  const agree = async () => {
    if (await confirm({ title: 'Has the client agreed to this brief?', body: 'The lists of what is included are then fixed. Anything new goes through a scope change.', action: 'Yes, they agreed', danger: false })) run(() => deliveryAPI.agreeBrief(id), 'The brief is agreed');
  };
  const reopen = async () => {
    if (await confirm({ title: 'Open the brief again?', body: 'The lists of what is included can then be changed without a scope change.', action: 'Open it', danger: false })) run(() => deliveryAPI.reopenBrief(id), 'The brief is open again');
  };
  return (
    <div className="grid items-start gap-6 xl:grid-cols-3">
      {editing && <BriefForm brief={plan.brief} agreed={!!plan.agreedOn} onClose={() => setEditing(false)} onSave={(form) => run(() => deliveryAPI.saveBrief(id, form), 'Brief saved')} />}
      {!empty && (
        <Printable>
          <article className="text-sm">
            <h1 className="font-display text-2xl">{project.name}</h1>
            <p className="mb-6 text-ink-2">{[project.clientName && `For ${project.clientName}`, plan.agreedOn ? `Agreed on ${dayText(plan.agreedOn)}` : 'Please check and confirm'].filter(Boolean).join('. ')}</p>
            <Brief brief={plan.brief} printed />
            {plan.milestones.length > 0 && <section className="mt-5 break-inside-avoid"><h3 className="text-[13px] font-normal text-ink-3">Milestones</h3><ul className="mt-1 space-y-1">{plan.milestones.map((m) => <li key={m._id} className="flex justify-between gap-6 border-b border-line py-1"><span>{m.title}</span><span>{dayText(m.due)}</span></li>)}</ul></section>}
            {missing.length > 0 && <section className="mt-5 break-inside-avoid"><h3 className="text-[13px] font-normal text-ink-3">What we need from you</h3><ul className="mt-1 space-y-1">{missing.map((m) => <li key={m._id} className="flex justify-between gap-6 border-b border-line py-1"><span>{m.title}</span><span>{dayText(m.due)}</span></li>)}</ul></section>}
          </article>
        </Printable>
      )}
      <Card
        className="xl:col-span-2"
        title="Brief"
        description={plan.agreedOn ? undefined : 'What you agree with the client before the work starts'}
        action={
          <>
            {plan.agreedOn && <Badge tone="good" dot>Agreed {dayText(plan.agreedOn)}{plan.agreedBy?.name ? `, ${plan.agreedBy.name}` : ''}</Badge>}
            {!empty && <button type="button" onClick={() => printAs(`Brief ${project.name}`)} className="btn-secondary btn-sm"><Printer size={14} strokeWidth={1.5} /> Print or save as PDF</button>}
            {plan.agreedOn && hasFullAccess(user) && <button type="button" disabled={busy} onClick={reopen} className="btn-quiet btn-sm">Open again</button>}
            {!empty && can.sheet && <button type="button" onClick={() => setEditing(true)} className="btn-secondary btn-sm">Edit</button>}
            {!empty && can.run && !plan.agreedOn && !['waiting', 'question'].includes(data.review) && <button type="button" disabled={busy} onClick={agree} className="btn-primary btn-sm">Client agreed</button>}
          </>
        }
        flush={empty}
      >
        {empty ? <Empty title="No brief yet" action={can.sheet && <button type="button" onClick={() => setEditing(true)} className="btn-primary">Write the brief</button>}>Write down what is included and what is not, so everybody builds the same thing.</Empty> : <Brief brief={plan.brief} />}
      </Card>
      <PlanItems
        {...props}
        list="materials"
        noun="item"
        title="From the client"
        description="Texts, pictures, logins. Tick what has arrived."
        tick="Received"
        doneText="Received"
        blank={{ title: '', due: '', note: '' }}
        fields={[{ name: 'title', label: 'What you need', required: true, wide: true, maxLength: 200, placeholder: 'Logo as a vector file' }, { name: 'due', label: 'Needed by', type: 'date', optional: true }, { name: 'note', label: 'Note', wide: true, optional: true, maxLength: 500 }]}
        detail={(m) => [m.due ? `Needed by ${dayText(m.due)}` : 'No date', m.note].filter(Boolean).join('. ')}
        empty="Nothing to wait for."
      />
    </div>
  );
}
