'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { docTemplatesAPI } from '../../lib/api';
import { takeImported } from '../../lib/documents/imported';
import { errorText } from '../../lib/people';
import { managesPaper } from '../../lib/roles';
import { useAuth } from '../../contexts/AuthContext';
import { usePaper } from '../../hooks/usePaper';
import { useConfirm } from '../Confirm';
import { LoadError, PageLoading } from '../ui';
import PaperSelect from './PaperSelect';
import Side from './Side';
import Writer from './Writer';

const EMPTY = { type: 'doc', content: [{ type: 'paragraph' }] };

// A template is used by others, so it is only saved when its author says so.
export default function TemplateEditor({ id }) {
  const router = useRouter();
  const { user } = useAuth();
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const editor = useRef(null);
  const seen = useRef(null);
  const { paper, list } = usePaper(form?.letterhead);
  const isNew = id === 'new';

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data: { data: d } } = await (isNew ? docTemplatesAPI.list() : docTemplatesAPI.get(id));
      const imported = isNew ? takeImported() : null;
      const template = d.template || { name: '', note: '', area: d.areas.find((a) => a.canEdit)?.key, about: 'none', letterhead: 'default', canEdit: true, content: EMPTY, ...imported };
      seen.current = template.updatedAt;
      setData({ ...d, template });
      setForm({ name: template.name, note: template.note || '', area: template.area, about: template.about, letterhead: template.letterhead });
      setDirty(!!imported);
      setVersion((v) => v + 1);
    } catch {
      setFailed(true);
    }
  }, [id, isNew]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (failed) return <LoadError what="this template" onRetry={load} />;
  if (!data || !form || !paper) return <PageLoading />;
  const { template } = data;
  const editable = template.canEdit;
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };
  const fields = data.fields[form.about] || data.fields.none;
  const areas = data.areas.filter((a) => a.canEdit || a.key === form.area);

  const save = async () => {
    if (!form.name.trim()) return toast.error('Give the template a name');
    setSaving(true);
    try {
      const body = { ...form, content: editor.current.getJSON(), seen: seen.current };
      const { data: { data: saved } } = await (isNew ? docTemplatesAPI.create(body) : docTemplatesAPI.save(id, body));
      seen.current = saved.updatedAt;
      setDirty(false);
      toast.success('Template saved');
      if (isNew) router.replace(`/documents/templates/${saved._id}`);
      else setData((d) => ({ ...d, template: { ...d.template, changed: !!d.template.standard } }));
    } catch (err) {
      toast.error(errorText(err, 'Could not save the template'));
    }
    setSaving(false);
    return null;
  };
  const leave = async (e) => {
    if (!dirty) return;
    e.preventDefault();
    if (await confirm({ title: 'Leave without saving?', body: 'Your changes to this template are lost.', action: 'Leave' })) router.push('/documents/templates');
  };
  const remove = async () => {
    const back = !!template.standard;
    if (!(await confirm(back ? { title: 'Go back to the standard text?', body: 'The changes your company made to this template are lost.', action: 'Go back' } : { title: `Delete ${form.name}?`, body: 'Documents that were made from it stay.' }))) return;
    try {
      await docTemplatesAPI.delete(id);
      toast.success(back ? 'This is the standard text again' : 'Deleted');
      setDirty(false);
      if (back) router.replace('/documents/templates');
      else router.push('/documents/templates');
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the template'));
    }
  };
  const insert = (f) => editor.current.chain().focus().insertContent(f.block ? { type: 'fieldBlock', attrs: { key: f.key } } : { type: 'field', attrs: { key: f.key } }).run();
  const wrongFields = form.about !== template.about;

  return (
    <div className="-mt-6">
      <div className="-mx-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 md:-mx-8 md:px-5">
        <Link href="/documents/templates" onClick={leave} aria-label="All templates" title="All templates" className="btn-icon"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <div className="min-w-0 flex-1 basis-60">
          <input aria-label="Name of the template" placeholder="Name of the template" value={form.name} disabled={!editable} maxLength={100} onChange={(e) => set({ name: e.target.value })} className="h-8 w-full min-w-0 truncate rounded-md bg-transparent px-1.5 text-[16px] font-semibold placeholder:text-ink-3 hover:bg-canvas focus:bg-canvas focus:outline-none" />
          <p className="px-1.5 text-[13px] text-ink-3">{!editable ? 'You can use this template, not change it' : dirty ? 'Changed, not saved yet' : 'Template'}</p>
        </div>
        {editable && <button type="button" disabled={saving || (!dirty && !isNew)} onClick={save} className="btn-primary">{saving ? 'Saving…' : 'Save template'}</button>}
      </div>
      <Writer
        key={`${id}-${version}`}
        content={template.content}
        labels={data.labels}
        paper={paper}
        editable={editable}
        onReady={(e) => { editor.current = e; }}
        onChange={() => setDirty(true)}
        side={editable && (
          <>
            <Side title="Filled in from the ERP" note="Click one to put it in the text">
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] text-ink-2">This template is about</span>
                  <select value={form.about} onChange={(e) => set({ about: e.target.value })} className="input"><option value="none">Nothing, just text</option>{data.kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select>
                  {wrongFields && <span className="mt-1.5 block text-[13px] text-ink-3">Take out the green details that belong to something else.</span>}
                </label>
                <ul className="flex flex-wrap gap-1.5">
                  {fields.map((f) => <li key={f.key}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(f)} className="rounded-md bg-brand-tint px-2 py-1 text-left text-[13px] font-medium text-brand hover:bg-[#D5ECDF]">{f.label}</button></li>)}
                </ul>
                <p className="text-[13px] text-ink-3">Write what differs every time in [square brackets]. It turns yellow, so nobody forgets it.</p>
              </div>
            </Side>
            <Side title="Settings">
              <div className="space-y-4">
                <label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">Department</span><select value={form.area} onChange={(e) => set({ area: e.target.value })} className="input">{areas.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}</select></label>
                <label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">When to use it <span className="text-ink-3">(optional)</span></span><input value={form.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} className="input" /></label>
                <PaperSelect value={form.letterhead} list={list} manages={managesPaper(user)} onChange={(v) => set({ letterhead: v })} />
                {!isNew && (!template.standard || template.changed) && <button type="button" onClick={remove} className="btn-quiet -ml-3 px-3 text-bad hover:text-bad"><Trash2 size={16} strokeWidth={1.5} /> {template.standard ? 'Back to the standard text' : 'Delete this template'}</button>}
              </div>
            </Side>
          </>
        )}
      />
    </div>
  );
}
