'use client';

import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { techNotesAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { NOTE_KINDS } from '../../lib/development';
import { labelOf } from '../../lib/projects';
import { shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput } from '../ui';
import OneProject, { ProjectPicker } from './OneProject';

const LINKS = [['repository', 'Code'], ['testSite', 'Test site'], ['liveSite', 'Live site']];
const TEXTS = [['stack', 'Built with'], ['setup', 'How to start working on it'], ['branches', 'How code goes live']];

function SheetForm({ sheet, manages, onClose, onSave }) {
  const link = { optional: true, maxLength: 300, placeholder: 'https://' };
  return (
    <RecordForm
      title="Technical sheet"
      description="Never write logins or keys here. Say who has them."
      initial={{ ...Object.fromEntries([...LINKS, ...TEXTS].map(([k]) => [k, sheet?.[k] || ''])), reviewRequired: !!sheet?.reviewRequired }}
      onClose={onClose}
      onSave={onSave}
      sections={[
        { fields: [
          { name: 'repository', label: 'Where the code is', wide: true, ...link },
          { name: 'testSite', label: 'Test site', ...link },
          { name: 'liveSite', label: 'Live site', ...link },
          { name: 'stack', label: 'Built with', wide: true, optional: true, maxLength: 300, placeholder: 'Next.js, Node.js, MongoDB' },
          { name: 'setup', label: 'How to start working on it', type: 'textarea', wide: true, optional: true, maxLength: 4000 },
          { name: 'branches', label: 'How code goes live', type: 'textarea', wide: true, optional: true, maxLength: 1000, placeholder: 'A branch per task, a pull request to main, live after a release is approved' },
        ] },
        manages && { title: 'Rules', fields: [{ name: 'reviewRequired', wide: true, render: (form, set) => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.reviewRequired} onChange={(e) => set({ reviewRequired: e.target.checked })} /><span>Code review needed<span className="block text-[13px] text-ink-3">Developers can only hand in a task on this project after a colleague approved the code</span></span></label> }] },
      ].filter(Boolean)}
    />
  );
}

function ProjectNotes({ project }) {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(() => techNotesAPI.list(project));
  const [editing, setEditing] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the technical notes" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { sheet, notes, canWrite } = data;
  const words = query.trim().toLowerCase();
  const rows = notes.filter((n) => `${n.title} ${n.body} ${labelOf(NOTE_KINDS, n.kind)}`.toLowerCase().includes(words));
  const filled = sheet && [...LINKS, ...TEXTS].some(([k]) => sheet[k]);
  const remove = async (n) => {
    if (await confirm({ title: 'Delete this note?', body: n.title })) run(() => techNotesAPI.delete(n._id), 'Deleted');
  };
  const add = canWrite && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add note</button>;
  return (
    <>
      {sheetOpen && <SheetForm sheet={sheet} manages={data.manages} onClose={() => setSheetOpen(false)} onSave={(form) => run(() => techNotesAPI.saveSheet(project, form), 'Saved')} />}
      {editing && (
        <RecordForm
          title={editing._id ? 'Edit note' : 'Add note'}
          initial={{ kind: editing.kind || 'how_to', title: editing.title || '', body: editing.body || '' }}
          onClose={() => setEditing(null)}
          onSave={(form) => run(() => (editing._id ? techNotesAPI.update(editing._id, form) : techNotesAPI.create({ ...form, project })), 'Saved')}
          sections={(form) => [{ fields: [
            { name: 'title', label: 'Title', required: true, wide: true, maxLength: 160 },
            { name: 'kind', label: 'Kind', wide: true, options: NOTE_KINDS },
            { name: 'body', label: 'Note', type: 'textarea', required: true, wide: true, maxLength: 10000, rows: 12, hint: { decision: 'What you chose, what else you looked at, and why', problem: 'What happened, why, and how to stop it next time', integration: 'What it connects to, how, and who has the login', how_to: 'The steps, so that somebody new can follow them' }[form.kind] },
          ] }]}
        />
      )}
      <PageHeader title="Technical notes" description="What the next developer needs to know, without having to ask" actions={add} />
      <div className="space-y-6">
        <ProjectPicker tab="notes" projects={data.projects} value={project} />
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <Card title="Technical sheet" action={canWrite && <button type="button" onClick={() => setSheetOpen(true)} className="btn-secondary btn-sm">{filled ? 'Edit' : 'Fill in'}</button>}>
            {filled ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-x-4 gap-y-1">{LINKS.filter(([k]) => sheet[k]).map(([k, label]) => <a key={k} href={sheet[k]} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">{label} <ExternalLink size={14} strokeWidth={1.5} /></a>)}</div>
                <dl className="space-y-4">{TEXTS.filter(([k]) => sheet[k]).map(([k, label]) => <div key={k}><dt className="text-[13px] text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{sheet[k]}</dd></div>)}</dl>
              </div>
            ) : <p className="text-ink-3">Where the code is, how to start, and how it goes live.</p>}
            {sheet?.reviewRequired && <p className="mt-4"><Badge tone="info">Code review needed</Badge></p>}
          </Card>
          <div className="space-y-4 lg:col-span-2">
            {notes.length > 3 && <SearchInput value={query} onChange={setQuery} placeholder="Search notes" />}
            {rows.map((n) => (
              <Card key={n._id} title={n.title} description={`${labelOf(NOTE_KINDS, n.kind)}, ${n.changedBy?.name || n.createdBy?.name || 'former colleague'}, ${shortDate(n.updatedAt)}`} action={canWrite && <><IconButton icon={Pencil} label={`Edit ${n.title}`} onClick={() => setEditing(n)} />{n.canDelete && <IconButton icon={Trash2} label={`Delete ${n.title}`} disabled={busy} onClick={() => remove(n)} />}</>}>
                <p className="max-w-prose whitespace-pre-line break-words">{n.body}</p>
              </Card>
            ))}
            {!rows.length && <Card flush><Empty title={notes.length ? 'No notes match' : 'No notes yet'}>{!notes.length && canWrite && 'Write down a decision, a tricky setup or a problem you solved, while you still remember it.'}</Empty></Card>}
          </div>
        </div>
      </div>
    </>
  );
}

export default function NotesPanel() {
  return <OneProject tab="notes" title="Technical notes" fetcher={techNotesAPI.list} View={ProjectNotes} />;
}
