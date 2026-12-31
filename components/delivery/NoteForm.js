'use client';

import toast from 'react-hot-toast';
import { notesAPI } from '../../lib/api';
import { NOTE_KINDS } from '../../lib/delivery';
import RecordForm from '../RecordForm';

// Who somebody can write to, depending on what it is about.
function receivers({ side, aboveBd, people }, project, lead) {
  return [
    (side !== 'bd_manager' || aboveBd) && ['bd_manager', 'BD Manager'],
    side !== 'bd' && (project ? project.bd : lead || people.length > 0) && ['bd', project ? 'The BD who won it' : lead ? 'The BD of this client' : 'Somebody in BD'],
    side !== 'project_manager' && project?.manager && ['project_manager', 'Project manager'],
  ].filter(Boolean);
}

// `about` fixes the project or the client: { project } or { lead }. Otherwise it can be chosen.
export default function NoteForm({ from, about, run, onClose }) {
  const { side, projects = [], leads = [], milestones = [] } = from;
  const read = (f) => {
    const [kind, id] = f.about.split(':');
    return { project: about?.project || (kind === 'project' ? projects.find((p) => p._id === id) : null), lead: about?.lead || (kind === 'lead' ? leads.find((l) => l._id === id) : null) };
  };
  const target = (f) => {
    const { project, lead } = read(f);
    const options = receivers({ people: [], ...from }, project, lead);
    return { project, lead, options, to: options.some(([id]) => id === f.to) ? f.to : options[0]?.[0] };
  };
  return (
    <RecordForm
      title="Send a note or a request"
      description={about?.project?.name || about?.lead?.clientName}
      submitLabel="Send"
      initial={{ about: '', to: '', person: '', kind: side === 'project_manager' ? 'client' : 'request', milestone: '', text: '', due: '' }}
      onClose={onClose}
      onSave={(f) => {
        const { project, lead, to } = target(f);
        if (!to) { toast.error('Choose what it is about first'); return false; }
        return run(() => notesAPI.create({ ...f, to, project: project?._id, lead: lead?._id }), 'Sent');
      }}
      sections={(f) => {
        const { project, lead, options, to } = target(f);
        const shared = [side, to].includes('project_manager');
        return [{ fields: [
          !about && { name: 'about', label: 'About', wide: true, required: side === 'project_manager', options: [['', side === 'project_manager' ? 'Choose the project' : 'Nothing in particular'], ...projects.map((p) => [`project:${p._id}`, `Project: ${p.name}`]), ...leads.map((l) => [`lead:${l._id}`, `Client: ${l.clientName}`])] },
          { name: 'to', label: 'To', wide: to !== 'bd' || !!project || !!lead, options: options.length ? options : [['', 'Choose what it is about first']], hint: side !== 'project_manager' && to === 'project_manager' ? 'Project managers do not see amounts, so leave them out' : undefined },
          to === 'bd' && !project && !lead && { name: 'person', label: 'Who', required: true, options: [['', 'Choose'], ...(from.people || []).map((p) => [p._id, p.name])] },
          { name: 'kind', label: 'What it is', wide: true, options: NOTE_KINDS },
          f.kind === 'blocker' && shared && milestones.length > 0 && { name: 'milestone', label: 'Which milestone it holds up', wide: true, options: [['', 'None in particular'], ...milestones.map((m) => [m._id, m.title])] },
          { name: 'text', label: f.kind === 'client' ? 'What you need from the client' : 'Message', type: 'textarea', required: true, wide: true, maxLength: 2000, hint: f.kind === 'client' && shared && project ? 'It also goes on the list of what the client still has to send' : undefined },
          f.kind !== 'note' && { name: 'due', label: 'Needed by', type: 'date', optional: true, wide: true },
        ].filter(Boolean) }];
      }}
    />
  );
}
