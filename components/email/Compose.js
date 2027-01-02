'use client';

import { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Paperclip, X } from 'lucide-react';
import { documentsAPI, mailAPI, mailTemplatesAPI } from '../../lib/api';
import { MAX_FILES, fileSize, readFile, signatureHtml } from '../../lib/mail';
import { reportDraft, splitMail, textToHtml } from '../../lib/ai';
import { errorText, plural } from '../../lib/people';
import { canSeeSalaries } from '../../lib/roles';
import { useAuth } from '../../contexts/AuthContext';
import AiHelp from '../ai/AiHelp';
import PeopleField from '../requests/PeopleField';
import { useConfirm } from '../Confirm';
import { useDialog } from '../useDialog';
import { Loading } from '../ui';
import Frame from './Frame';
import PeopleInput from './PeopleInput';
import RichText from './RichText';

// Starts the text from a template. One about a record asks which one, and the ERP fills in the details.
function TemplatePicker({ about: startAbout, record: startRecord, template: startTemplate, onFill, onClose }) {
  const [data, setData] = useState(null);
  const [records, setRecords] = useState({});
  const [template, setTemplate] = useState(startTemplate || '');
  const [record, setRecord] = useState(startRecord || '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    mailTemplatesAPI.list().then((res) => setData(res.data.data)).catch((err) => { toast.error(errorText(err, 'Could not load the templates')); onClose(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const list = data?.templates.filter((t) => !startAbout || t.about === startAbout || t.about === 'none') || [];
  const groups = [...new Set(list.map((t) => t.group || 'Your own'))].sort((a, b) => (b === 'Your own') - (a === 'Your own'));
  const chosen = list.find((t) => t._id === template);
  const about = chosen?.about !== 'none' ? chosen?.about : null;
  useEffect(() => {
    if (!about || records[about]) return;
    mailTemplatesAPI.records(about).then((res) => setRecords((r) => ({ ...r, [about]: res.data.data }))).catch(() => toast.error('Could not load the list'));
  }, [about, records]);
  const use = async () => {
    setBusy(true);
    try {
      onFill((await mailTemplatesAPI.fill(template, about ? record : undefined)).data.data);
    } catch (err) {
      toast.error(errorText(err, 'Could not use this template'));
      setBusy(false);
    }
  };
  if (!data) return <Loading rows={1} />;
  if (!list.length) return <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-4 py-3"><p className="text-ink-2">There are no templates {startAbout ? 'for this ' : ''}yet. Add one under Email, Templates.</p><button type="button" onClick={onClose} className="btn-quiet btn-sm">Close</button></div>;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-canvas p-3">
      <select aria-label="Template" className="input w-full sm:w-auto sm:flex-1" value={template} onChange={(e) => { setTemplate(e.target.value); if (!startRecord) setRecord(''); }}>
        <option value="">Choose a template</option>
        {groups.map((g) => <optgroup key={g} label={g}>{list.filter((t) => (t.group || 'Your own') === g).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</optgroup>)}
      </select>
      {about && !(startRecord && startAbout === about) && (
        <select aria-label={data.kinds.find((k) => k.key === about)?.label} className="input w-full sm:w-auto sm:flex-1" value={record} onChange={(e) => setRecord(e.target.value)}>
          <option value="">{records[about] ? `Choose ${data.kinds.find((k) => k.key === about)?.label.toLowerCase()}` : 'Loading…'}</option>
          {(records[about] || []).map((r) => <option key={r._id} value={r._id}>{r.label}{r.detail ? ` (${r.detail})` : ''}</option>)}
        </select>
      )}
      <button type="button" disabled={busy || !template || (about && !record)} onClick={use} className="btn-secondary">Use</button>
      <button type="button" onClick={onClose} className="btn-quiet">Cancel</button>
    </div>
  );
}

export default function Compose({ draft, boxes, title = 'New email', about, record, template, onClose, onSent }) {
  const [form, setForm] = useState(draft);
  const [boxId, setBoxId] = useState(draft.box);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState(!!about || !!template);
  const [more, setMore] = useState(draft.cc.length > 0);
  const [preview, setPreview] = useState(null);
  const picker = useRef(null);
  const confirm = useConfirm();
  const id = useId();
  const box = boxes.find((b) => b._id === boxId) || boxes[0];
  // HR and Accounts pick employees by name. Several people do not see each other's addresses.
  const { user } = useAuth();
  const byName = canSeeSalaries(user);
  const [people, setPeople] = useState(null);
  const [chosen, setChosen] = useState(null);
  useEffect(() => {
    if (byName) documentsAPI.people().then((res) => setPeople(res.data.data.filter((p) => p.email))).catch(() => {});
  }, [byName]);
  const asPerson = (p) => ({ name: p.employeeName, address: p.email });
  const person = about === 'employee' && people?.find((p) => p._id === record);
  useEffect(() => { if (person) setForm((f) => (f.to.length ? f : { ...f, to: [asPerson(person)] })); }, [person]);
  const addPeople = () => {
    const found = people.filter((p) => chosen.includes(p._id)).map(asPerson);
    const key = found.length > 1 ? 'bcc' : 'to';
    set({ [key]: [...form[key], ...found.filter((p) => !form[key].some((v) => v.address.toLowerCase() === p.address.toLowerCase()))] });
    if (key === 'bcc') setMore(true);
    setChosen(null);
  };
  const set = (patch) => { setDirty(true); setForm((f) => ({ ...f, ...patch })); };
  const isReply = !!form.inReplyTo;

  const close = async () => {
    if (sending) return;
    if (dirty && !(await confirm({ title: 'Discard this email?', body: 'What you wrote has not been sent or saved.', action: 'Discard' }))) return;
    onClose();
  };
  const ref = useDialog(close);

  const fill = ({ to, subject, html, branded, missing }) => {
    setDirty(true);
    setForm((f) => ({ ...f, to: f.to.length ? f.to : to, subject: isReply ? f.subject : subject, html: isReply ? html + f.html : html + signatureHtml(box), branded }));
    setVersion((v) => v + 1);
    setPicking(false);
    if (missing.length) toast(`Not in the ERP yet, so fill it in yourself: ${missing.join(', ')}`, { duration: 7000 });
  };
  // The AI only changes what they wrote themselves, not the signature or the email below it.
  const aiDraft = useRef(null);
  const parts = () => splitMail(form.html, box?.signature);
  const useDraft = (text, draft) => {
    const before = { html: form.html, draft: aiDraft.current };
    const put = (html) => { set({ html }); setVersion((v) => v + 1); };
    put(textToHtml(text) + parts().rest);
    aiDraft.current = draft;
    return () => { put(before.html); aiDraft.current = before.draft; };
  };
  const attach = async (list) => {
    const chosen = [...list];
    if (form.files.reduce((s, f) => s + f.size, 0) + chosen.reduce((s, f) => s + f.size, 0) > MAX_FILES) return toast.error('Attachments can be 20 MB together. Share a link instead');
    try {
      const files = await Promise.all(chosen.map((f) => readFile(f)));
      setDirty(true);
      return setForm((f) => ({ ...f, files: [...f.files, ...files] }));
    } catch {
      return toast.error('Could not read the file');
    }
  };
  const show = async () => {
    try {
      setPreview((await mailTemplatesAPI.preview({ html: form.html, branded: form.branded })).data.data.html);
    } catch (err) {
      toast.error(errorText(err, 'Could not show the email'));
    }
  };
  const send = async (e) => {
    e.preventDefault();
    if (!form.to.length && !form.cc.length && !form.bcc.length) return toast.error('Say who this email is for');
    const open = !isReply && `${form.subject} ${form.html.replace(/<[^>]*>/g, ' ')}`.match(/\[[a-z][^\]]{3,60}\]/i);
    if (open && !(await confirm({ title: `Still says ${open[0]}`, body: 'This part of the template has not been filled in.', action: 'Send anyway', danger: false }))) return undefined;
    if (!form.subject.trim() && !(await confirm({ title: 'Send without a subject?', action: 'Send', danger: false }))) return undefined;
    setSending(true);
    try {
      const { to, cc, bcc, subject, html, branded, files, inReplyTo, references, folder, uid } = form;
      const { saved, rejected } = (await mailAPI.send(box._id, { to, cc, bcc, subject, html, branded, files: files.map(({ name, data }) => ({ name, data })), inReplyTo, references, ...(box._id === draft.box && { folder, uid }) })).data.data;
      if (rejected.length) toast.error(`Sent, but the mail server refused ${rejected.join(', ')}`, { duration: 8000 });
      else toast.success(saved ? 'Sent' : 'Sent. A copy could not be put in the Sent folder');
      reportDraft(aiDraft.current, parts().own);
      onSent();
      return onClose();
    } catch (err) {
      toast.error(errorText(err, 'Could not send. Check your connection and look in Sent before you try again'), { duration: 8000 });
      setSending(false);
      return undefined;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 animate-fade" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form ref={ref} onSubmit={send} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="flex h-full w-full max-w-3xl flex-col bg-surface shadow-float animate-drawer focus:outline-none">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
          <h2 id={id} className="text-lg leading-6">{title}</h2>
          <div className="flex items-center gap-1">
            {!picking && !preview && <button type="button" onClick={() => setPicking(true)} className="btn-quiet btn-sm">Use a template</button>}
            <button type="button" aria-label="Close" onClick={close} className="btn-icon -mr-2"><X size={18} strokeWidth={1.5} /></button>
          </div>
        </div>
        {preview ? (
          <div className="flex-1 overflow-y-auto p-5"><p className="mb-3 font-medium">{form.subject || 'No subject'}</p><Frame html={preview} title="Preview" /></div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-3">
            {picking && <div className="mb-3"><TemplatePicker about={about} record={record} template={template} onFill={fill} onClose={() => setPicking(false)} /></div>}
            {boxes.length > 1 && (
              <div className="flex items-center gap-3 border-b border-line py-1.5">
                <span className="w-8 shrink-0 text-[13px] text-ink-3">From</span>
                <select aria-label="From" value={box._id} onChange={(e) => setBoxId(e.target.value)} className="input h-8 border-0 px-0 hover:border-0">{boxes.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.address})</option>)}</select>
              </div>
            )}
            <PeopleInput label="To" autoFocus={!isReply} value={form.to} onChange={(to) => set({ to })} action={<>{people?.length > 0 && !chosen && <button type="button" onClick={() => setChosen([])} className="btn-quiet btn-sm">Employees</button>}{!more && <button type="button" onClick={() => setMore(true)} className="btn-quiet btn-sm">Cc, Bcc</button>}</>} />
            {chosen && (
              <div className="my-3 rounded-lg bg-canvas p-3">
                <PeopleField people={people} chosen={chosen} onChange={setChosen} />
                <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" disabled={!chosen.length} onClick={addPeople} className="btn-secondary btn-sm">Add</button><button type="button" onClick={() => setChosen(null)} className="btn-quiet btn-sm">Cancel</button>{chosen.length > 1 && <span className="text-[13px] text-ink-3">They go in Bcc, so nobody sees the other addresses</span>}</div>
              </div>
            )}
            {more && <PeopleInput label="Cc" value={form.cc} onChange={(cc) => set({ cc })} />}
            {more && <PeopleInput label="Bcc" value={form.bcc} onChange={(bcc) => set({ bcc })} />}
            <input aria-label="Subject" placeholder="Subject" maxLength={300} value={form.subject} onChange={(e) => set({ subject: e.target.value })} className="h-11 w-full bg-transparent text-base font-medium placeholder:font-normal placeholder:text-ink-3 focus:outline-none" />
            <RichText label="Text of the email" autoFocus={isReply} value={form.html} version={version} onChange={(html) => set({ html })} className="min-h-[320px]" />
            <AiHelp feature="email" text={() => parts().own} original={() => (isReply ? parts().original : '')} onUse={useDraft} className="mt-3" />
            {form.files.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {form.files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border border-line pl-2.5 text-[13px]">
                    <span className="truncate">{f.name}</span><span className="shrink-0 text-ink-3">{fileSize(f.size)}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => set({ files: form.files.filter((x) => x !== f) })} className="flex h-8 w-8 items-center justify-center text-ink-3 hover:text-ink"><X size={13} strokeWidth={1.5} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <input ref={picker} type="file" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ''; }} />
            <button type="button" onClick={() => picker.current.click()} className="btn-quiet btn-sm -ml-3"><Paperclip size={15} strokeWidth={1.5} /> {form.files.length ? plural(form.files.length, 'file') : 'Attach'}</button>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={form.branded} onChange={(e) => set({ branded: e.target.checked })} /> Company header</label>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => (preview ? setPreview(null) : show())} className="btn-secondary">{preview ? 'Back to editing' : 'Preview'}</button>
            <button disabled={sending} className="btn-primary">{sending ? 'Sending…' : 'Send'}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
