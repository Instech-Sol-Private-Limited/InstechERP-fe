'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { FileUp } from 'lucide-react';
import { letterheadsAPI } from '../../lib/api';
import { keepImported } from '../../lib/documents/imported';
import { errorText } from '../../lib/people';
import SidePanel from '../SidePanel';
import { SheetPicture } from './Paper';

const SAMPLE = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'The text goes here' }] }, ...Array.from({ length: 14 }, () => ({ type: 'paragraph', content: [{ type: 'text', text: 'This is only an example, to show where the words of a letter start and stop on your paper. Change the distances until nothing overlaps.' }] }))] };
const SIDES = [['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']];

export function Margins({ value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-ink-2">Distance from the edge of the paper, in mm</legend>
      <div className="grid grid-cols-4 gap-2">
        {SIDES.map(([key, label]) => <label key={key} className="block min-w-0"><span className="mb-1 block text-[13px] text-ink-3">{label}</span><input type="number" min={0} max={200} value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value === '' ? '' : Number(e.target.value) })} className="input px-2" /></label>)}
      </div>
    </fieldset>
  );
}
export const drawable = (margins) => Object.fromEntries(Object.entries(margins).map(([k, v]) => [k, Number(v) || 0]));

// Takes a Word or PDF file of the company: its paper, its text, or both.
export default function UploadFile({ canPaper, canText, wants = 'paper', onSaved, onClose }) {
  const router = useRouter();
  const picker = useRef(null);
  const [read, setRead] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (read) return undefined;
    // A file that misses the box must not replace the page.
    const stop = (e) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop); };
  }, [read]);

  const choose = async (file) => {
    if (!file) return;
    setProblem('');
    setBusy('Reading the file…');
    try {
      const { readUpload } = await import('../../lib/documents/read');
      const r = await readUpload(file);
      const paper = canPaper && r.hasPaper && (r.isPaper || (wants === 'paper' && !r.isText));
      const text = canText && !!r.text && (r.isText || (wants === 'text' && !paper));
      if (!(canPaper && r.hasPaper) && !(canText && r.text)) throw new Error(canPaper ? 'This Word file has no header or footer, and no text. If your logo is in the page itself, save the file as PDF and upload that.' : 'There is no text in this file.');
      setRead(r);
      setForm({ name: r.name, paper, text, margins: r.margins || {} });
    } catch (err) {
      setProblem(err.message);
    }
    setBusy('');
  };
  const save = async (leave) => {
    setBusy('Saving…');
    setProblem('');
    try {
      let letterhead = 'default';
      if (form.paper) {
        const { kind, file, fileName, width, height, first, next } = read;
        letterhead = (await letterheadsAPI.create({ name: form.name, kind, file, fileName, width, height, first, next, margins: drawable(form.margins), isDefault: form.main })).data.data._id;
        toast.success('Letterhead added');
        onSaved?.();
      }
      if (form.text) {
        const [{ generateJSON }, { textExtensions }] = await Promise.all([import('@tiptap/core'), import('../../lib/documents/extensions')]);
        keepImported({ name: form.name, content: generateJSON(read.text, textExtensions()), letterhead });
        router.push('/documents/templates/new');
      }
      leave();
    } catch (err) {
      setProblem(errorText(err, 'Could not save. Please try again.'));
      setBusy('');
    }
  };

  const tick = (key, title, about) => (
    <label className="flex cursor-pointer gap-3 rounded-lg border border-line p-4 hover:bg-canvas">
      <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} className="mt-0.5 shrink-0" />
      <span><span className="block font-medium">{title}</span><span className="block text-[13px] text-ink-3">{about}</span></span>
    </label>
  );
  return (
    <SidePanel
      title="Upload a Word or PDF file"
      onClose={onClose}
      footer={read && ((leave) => (
        <>
          <button type="button" onClick={() => { setRead(null); setForm(null); }} className="btn-quiet mr-auto">Choose another file</button>
          <button type="button" disabled={!!busy || !form.name.trim() || (!form.paper && !form.text)} onClick={() => save(leave)} className="btn-primary">{busy || (form.text ? 'Save and open the text' : 'Save letterhead')}</button>
        </>
      ))}
    >
      {!read ? (
        <>
          <button
            type="button" disabled={!!busy} onClick={() => picker.current.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); }}
            className={`flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${over ? 'border-brand bg-brand-tint' : 'border-line-2 hover:border-brand hover:bg-canvas'}`}
          >
            <FileUp size={24} strokeWidth={1.5} className="text-brand" />
            <span className="font-semibold">{busy || 'Choose a file, or drop it here'}</span>
            <span className="text-[13px] text-ink-3">Word (.docx) or PDF, up to 7 MB</span>
          </button>
          <input ref={picker} type="file" accept=".docx,.pdf,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => { choose(e.target.files[0]); e.target.value = ''; }} />
          <ul className="mt-5 list-disc space-y-1.5 pl-5 text-ink-2">
            {canPaper && <li><b>Letterhead:</b> its header, footer and logo appear on every document.</li>}
            {canText && <li><b>Text:</b> a contract or letter you already use becomes a template that you can edit.</li>}
          </ul>
        </>
      ) : (
        <div className="space-y-5">
          <label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">Name</span><input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></label>
          <div className="space-y-2">
            {canPaper && read.hasPaper && tick('paper', 'Use it as letterhead', read.kind === 'word' ? 'Its header and footer go on every page' : read.isPaper ? 'The page goes behind the text' : 'This page is almost full, so text may run through it')}
            {canText && read.text && tick('text', 'Use its text as a template', read.kind === 'word' ? 'You can edit it next' : 'A PDF loses its tables and bold words. If you have the Word file, upload that')}
          </div>
          {canPaper && !read.hasPaper && <p className="rounded-lg bg-canvas px-4 py-3 text-[13px] text-ink-2">This file has no header or footer, so it cannot be a letterhead. If your logo is in the page itself, save the file as PDF and upload that.</p>}
          {form.paper && (
            <>
              <Margins value={form.margins} onChange={(margins) => setForm({ ...form, margins })} />
              <label className="flex items-center gap-2.5"><input type="checkbox" checked={!!form.main} onChange={(e) => setForm({ ...form, main: e.target.checked })} /> Make it the company letterhead for new documents</label>
              <SheetPicture content={SAMPLE} paper={{ ...read, margins: drawable(form.margins) }} className="rounded-lg border border-line shadow-card" />
              {read.kind === 'word' && <p className="text-[13px] text-ink-3">Looks different from Word? Save the file as PDF and upload that instead.</p>}
            </>
          )}
        </div>
      )}
      {problem && <p role="alert" className="mt-4 rounded-lg bg-bad-tint px-4 py-3 font-medium text-bad">{problem}</p>}
    </SidePanel>
  );
}
export { SAMPLE };
