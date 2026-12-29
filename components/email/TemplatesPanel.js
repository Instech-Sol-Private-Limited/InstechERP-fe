'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { mailTemplatesAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { errorText } from '../../lib/people';
import { ROLE_LABELS } from '../../lib/nav';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, LoadError, Loading, SearchInput } from '../ui';
import Frame from './Frame';
import RichText from './RichText';

const blank = { name: '', subject: '', html: '', about: 'none', branded: false, audience: 'me', roles: [] };
const audienceText = (t) => (t.audience === 'me' ? 'Only you' : t.audience === 'everyone' ? 'Everyone' : t.roles.map((r) => ROLE_LABELS[r]).join(', '));

function LivePreview({ html, branded }) {
  const [shown, setShown] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => mailTemplatesAPI.preview({ html, branded }).then((res) => setShown(res.data.data.html)).catch(() => {}), 400);
    return () => clearTimeout(timer);
  }, [html, branded]);
  return <div className="rounded-lg border border-line p-3"><Frame html={shown} title="Preview" /></div>;
}

function TemplateForm({ template: t, data, onClose, onSave }) {
  const [version, setVersion] = useState(0);
  const kinds = [['none', 'Nothing, just text'], ...data.kinds.map((k) => [k.key, k.label])];
  return (
    <RecordForm
      title={t._id ? `Edit ${t.name}` : 'New template'}
      submitLabel={t._id ? 'Save changes' : 'Add template'}
      initial={{ ...blank, ...t }}
      onClose={onClose}
      onSave={({ name, subject, html, about, branded, audience, roles }) => onSave({ name, subject, html, about, branded, audience, roles })}
      sections={(form) => {
        const fields = data.fields[form.about] || data.fields.none;
        return [
          {
            fields: [
              { name: 'name', label: 'Name of the template', required: true, maxLength: 80, wide: true, placeholder: 'Interview invitation' },
              { name: 'about', label: 'Filled in with the details of', wide: true, options: kinds, hint: 'You choose the record when you write the email' },
              { name: 'subject', label: 'Subject', maxLength: 200, wide: true },
              { name: 'subject-field', wide: true, render: (f, set) => (
                <select aria-label="Add a field to the subject" value="" className="input -mt-2 h-8 w-auto text-[13px]" onChange={(e) => set({ subject: `${f.subject}${f.subject && !f.subject.endsWith(' ') ? ' ' : ''}{{${e.target.value}}}` })}>
                  <option value="">Add a field to the subject</option>
                  {fields.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                </select>
              ) },
              { name: 'html', wide: true, render: (f, set) => <div><span className="mb-1.5 block text-[13px] text-ink-2">Text</span><RichText label="Text of the template" value={f.html} version={version} onChange={(html) => set({ html })} fields={fields} /></div> },
              { name: 'branded', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.branded} onChange={(e) => set({ branded: e.target.checked })} /> Show the company name above and its details below</label> },
            ],
          },
          data.canShare && {
            title: 'Who can use it',
            fields: [
              { name: 'audience', label: 'People', wide: true, options: [['me', 'Only me'], ['roles', 'Some roles'], ['everyone', 'Everyone with a login']] },
              form.audience === 'roles' && { name: 'roles', wide: true, render: (f, set) => <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">{Object.entries(ROLE_LABELS).filter(([r]) => !['superadmin', 'operations_manager'].includes(r)).map(([r, label]) => <label key={r} className="flex items-center gap-2.5"><input type="checkbox" checked={f.roles.includes(r)} onChange={(e) => set({ roles: e.target.checked ? [...f.roles, r] : f.roles.filter((x) => x !== r) })} /> {label}</label>)}</div> },
            ],
          },
          { title: 'Preview', fields: [{ name: 'preview', wide: true, render: (f) => <LivePreview html={f.html} branded={f.branded} /> }] },
          !t._id && data.starters.length > 0 && !form.html && {
            title: 'Or start from an example',
            fields: [{ name: 'starters', wide: true, render: (f, set) => <ul className="divide-y divide-line rounded-lg border border-line">{data.starters.map((s) => <li key={s.name}><button type="button" onClick={() => { set({ ...s, group: undefined }); setVersion((v) => v + 1); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-canvas"><span>{s.name}</span><span className="text-[13px] text-ink-3">{s.group}</span></button></li>)}</ul> }],
          },
        ].filter(Boolean).sort((a, b) => (b.title === 'Or start from an example') - (a.title === 'Or start from an example'));
      }}
    />
  );
}

export default function TemplatesPanel({ onUse, canWrite }) {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(mailTemplatesAPI.list);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the templates" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  const save = async (form) => {
    try {
      await (editing._id ? mailTemplatesAPI.update(editing._id, form) : mailTemplatesAPI.create(form));
      toast.success(editing._id ? 'Saved' : 'Template added');
      load();
      return true;
    } catch (err) {
      toast.error(errorText(err, 'Could not save the template'));
      return false;
    }
  };
  const remove = async (t) => {
    if (await confirm({ title: `Delete ${t.name}?`, body: t.audience === 'me' ? 'This cannot be undone.' : 'It is gone for everyone who uses it.' })) run(() => mailTemplatesAPI.delete(t._id), 'Deleted');
  };
  const kind = (key) => data.kinds.find((k) => k.key === key)?.label;
  const shown = data.templates.filter((t) => `${t.name} ${t.subject}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      {editing && <TemplateForm template={editing} data={data} onClose={() => setEditing(null)} onSave={save} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search templates" />
        <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New template</button>
      </div>
      <Card flush>
        {shown.length ? (
          <ul className="divide-y divide-line">
            {shown.map((t) => (
              <li key={t._id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{t.name}</span>{t.about !== 'none' && <Badge>{kind(t.about)}</Badge>}</p>
                  <p className="mt-0.5 truncate text-ink-2">{t.subject || 'No subject'}</p>
                  <p className="mt-0.5 text-[13px] text-ink-3">{audienceText(t)}{t.audience !== 'me' && t.createdBy && `, by ${t.createdBy.name}`}</p>
                </div>
                <div className="flex items-center gap-1">
                  {canWrite && <button type="button" onClick={() => onUse(t)} className="btn-secondary btn-sm"><Mail size={14} strokeWidth={1.5} /> Write</button>}
                  <IconButton icon={Copy} label={`Copy ${t.name}`} onClick={() => setEditing({ ...t, _id: undefined, name: `${t.name.slice(0, 73)} (copy)`, audience: 'me', roles: [] })} />
                  {t.canEdit && <IconButton icon={Pencil} label={`Edit ${t.name}`} onClick={() => setEditing(t)} />}
                  {t.canEdit && <IconButton icon={Trash2} label={`Delete ${t.name}`} disabled={busy} onClick={() => remove(t)} />}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={query ? 'No template matches' : 'No templates yet'} action={!query && <button type="button" onClick={() => setEditing({})} className="btn-secondary">New template</button>}>{query ? null : data.starters.length ? 'Write your own, or start from an example such as an interview invitation or a client update.' : 'Write the emails you send often once, and use them again.'}</Empty>
        )}
      </Card>
    </>
  );
}
