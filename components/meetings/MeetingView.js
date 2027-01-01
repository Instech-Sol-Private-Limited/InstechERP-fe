'use client';

import Link from 'next/link';
import { CalendarPlus, Copy, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { meetingsAPI } from '../../lib/api';
import { projectLink } from '../../lib/delivery';
import { PLACES, STATES, cityOf, clientTime, dayIn, invitation, saveToCalendar, spanIn } from '../../lib/meetings';
import { formatDay } from '../../lib/people';
import { labelOf } from '../../lib/projects';
import { followsProjects } from '../../lib/roles';
import { useAuth } from '../../contexts/AuthContext';
import SidePanel from '../SidePanel';
import { Badge } from '../ui';

const Fact = ({ label, children }) => (children ? <div className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div> : null);

export default function MeetingView({ meeting: m, data, busy, run, onForm, onClose }) {
  const { user } = useAuth();
  const { zone, host } = data;
  const [state, tone] = STATES[m.status];
  const over = new Date(m.end) < new Date(data.now);
  const live = m.can.change && m.status === 'booked';
  const copy = () => navigator.clipboard.writeText(invitation(m, zone, host)).then(() => toast.success('Copied. Paste it in the chat with the client'), () => toast.error('Could not copy. Your browser does not allow it.'));
  return (
    <SidePanel
      title={m.title}
      onClose={onClose}
      footer={m.can.change && ((leave) => (
        <>
          {!m.can.answer && <button type="button" onClick={() => onForm('cancel')} className="btn-quiet">Call off</button>}
          <button type="button" onClick={() => onForm('edit')} className="btn-secondary">Change details</button>
          <button type="button" onClick={() => onForm('move')} className="btn-secondary">Move</button>
          {m.can.answer && <button type="button" onClick={() => onForm('no')} className="btn-secondary">Not possible</button>}
          {m.can.answer && <button type="button" disabled={busy} onClick={async () => (await run(() => meetingsAPI.answer(m._id, { ok: true }), 'Confirmed')) && leave()} className="btn-primary">Confirm</button>}
        </>
      ))}
    >
      <div className="flex flex-wrap items-center gap-2"><Badge tone={m.status === 'booked' && over ? 'plain' : tone} dot>{m.status === 'booked' && over ? 'Over' : state}</Badge><Badge tone="info">{m.kind === 'client' ? 'Client meeting' : 'Talk'}</Badge></div>
      <p className="mt-4 text-[17px] font-semibold leading-7">{formatDay(dayIn(m.start, zone))}<br />{spanIn(m, zone)}</p>
      <p className="text-[13px] text-ink-3">{cityOf(zone)} time</p>
      {m.clientZone && <p className="mt-2 text-ink-2">For the client: {clientTime(m.start, m.clientZone)} in {cityOf(m.clientZone)}</p>}
      {live && (
        <div className="mt-4 flex flex-wrap gap-2">
          {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="btn-primary"><Video size={16} strokeWidth={1.75} /> Join</a>}
          <button type="button" onClick={() => saveToCalendar(m, host)} className="btn-secondary"><CalendarPlus size={16} strokeWidth={1.75} /> Add to my calendar</button>
          {m.kind === 'client' && !data.founder && <button type="button" onClick={copy} className="btn-secondary"><Copy size={16} strokeWidth={1.75} /> Copy invitation</button>}
        </div>
      )}
      {live && m.place === 'online' && !m.link && <p className="mt-3 rounded-lg bg-warn-tint px-3 py-2.5 text-warn">There is no meeting link yet. Add one under Change details.</p>}
      {m.answer && <p className="mt-4 rounded-lg bg-canvas px-3 py-2.5"><span className="text-ink-3">{m.status === 'declined' ? 'Why not: ' : 'Why it was called off: '}</span>{m.answer}</p>}
      <dl className="mt-6 grid grid-cols-2 gap-4">
        <Fact label="Client">{m.clientName && (m.opensLead && m.lead ? <Link href={`/bd?tab=leads&open=${m.lead._id}`} className="link">{m.clientName}</Link> : m.clientName)}</Fact>
        <Fact label="Booked by">{m.by?.name || 'A former user'}</Fact>
        <Fact label="Project">{m.project && (followsProjects(user) ? <Link href={projectLink(m.project._id)} className="link">{m.project.name}</Link> : m.project.name)}</Fact>
        <Fact label="Where">{labelOf(PLACES, m.place)}</Fact>
      </dl>
      {m.text && <section className="mt-6"><h3 className="mb-1 font-semibold">What to know before</h3><p className="whitespace-pre-wrap break-words">{m.text}</p></section>}
    </SidePanel>
  );
}
