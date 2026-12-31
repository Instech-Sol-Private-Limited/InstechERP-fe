'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Download, PencilLine, Send, Unlock, Upload } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { canEdit, canShow, fileError, shownUrl } from '../../lib/documents/files';
import { fileSize } from '../../lib/mail';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Loading } from '../ui';
import DocumentBar from './DocumentBar';
import FilePick from './FilePick';
import { FileIcon, openDocument } from './RecordDocuments';

const MOST_PAGES = 40;
function PdfPages({ blob, name, onFail }) {
  const box = useRef(null);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let current = true;
    const root = box.current;
    root.replaceChildren();
    import('../../lib/documents/read').then(({ drawPdf }) => drawPdf(blob, (canvas, pages) => {
      if (!current) return false;
      canvas.className = 'block h-auto w-full bg-white shadow-card'; // eslint-disable-line no-param-reassign
      root.appendChild(canvas);
      setTotal(pages);
      return true;
    }, MOST_PAGES)).catch(() => current && onFail('This PDF cannot be shown here. Open it instead.'));
    return () => { current = false; };
  }, [blob]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mx-auto max-w-[820px]">
      {!total && <Loading />}
      <div ref={box} role="img" aria-label={name} className="space-y-4" />
      {total > MOST_PAGES && <p className="mt-4 text-center text-ink-2">These are the first {MOST_PAGES} of {total} pages. Open it to see all.</p>}
    </div>
  );
}

function Preview({ document: d }) {
  const [url, setUrl] = useState(null);
  const [blob, setBlob] = useState(null);
  const [problem, setProblem] = useState('');
  const { type } = d.file;
  useEffect(() => {
    if (!canShow(type)) return undefined;
    let current = true;
    let made;
    documentsAPI.file(d._id).then(({ data }) => {
      if (!current) return;
      if (type === 'pdf') { setBlob(data); return; }
      made = shownUrl(data, type);
      setUrl(made);
    }).catch(async (err) => { const text = await fileError(err); if (current) setProblem(text); });
    return () => { current = false; if (made) URL.revokeObjectURL(made); };
  }, [d._id, d.version, type]);
  if (problem) return <p role="alert" className="p-8 text-center font-medium text-bad">{problem}</p>;
  if (!canShow(type)) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-2 p-8 text-center">
        <FileIcon document={d} />
        <p className="break-words text-[16px] font-semibold">{d.file.name}</p>
        <p className="max-w-md text-ink-2">{type === 'docx' ? 'Word files open in the editor here, or in Word after you download them.' : 'This kind of file cannot be shown here. Download it to open it.'}</p>
      </div>
    );
  }
  if (type === 'pdf' && blob) return <PdfPages blob={blob} name={d.name} onFail={setProblem} />;
  if (!url) return <Loading />;
  return <img src={url} alt={d.name} className="mx-auto max-h-[85vh] max-w-full rounded-lg bg-white shadow-card" />; // eslint-disable-line @next/next/no-img-element
}

export function NewFileForm({ id, seen, onSaved, onClose }) {
  return (
    <RecordForm
      title="Upload a new version"
      description="It takes the place of what is there now, which stays in the history"
      submitLabel="Upload"
      initial={{ files: [], note: '' }}
      onClose={onClose}
      onSave={async ({ files, note }) => {
        if (!files.length) throw new Error('Choose a file first.');
        await documentsAPI.replace(id, { file: { name: files[0].name, data: files[0].data }, note, seen });
        onSaved();
      }}
      sections={[{ fields: [
        { name: 'files', wide: true, render: (f, set) => <FilePick value={f.files} onChange={(files) => set({ files })} /> },
        { name: 'note', label: 'What changed', wide: true, optional: true, maxLength: 200, placeholder: 'Signed copy' },
      ] }]}
    />
  );
}

// A document that is a file: look at it, download it, go on with it in the editor, or give it a newer version.
export default function FileView({ data, busy, run, load, canSend, onSend, side }) {
  const { document: d } = data;
  const confirm = useConfirm();
  const [replacing, setReplacing] = useState(false);
  const final = d.status === 'final';
  const editable = d.canEdit && !final;

  const edit = async () => {
    if (d.file.type === 'pdf' && !(await confirm({ title: 'Edit the text of this PDF?', body: 'Only the words are taken over; the layout, tables and pictures are not. If you have the Word file, upload that as a new version instead. The PDF stays in the history.', action: 'Edit the text', danger: false }))) return;
    run(async () => {
      const blob = (await documentsAPI.file(d._id)).data;
      const [{ readUpload }, { generateJSON }, { textExtensions }] = await Promise.all([import('../../lib/documents/read'), import('@tiptap/core'), import('../../lib/documents/extensions')]);
      const read = await readUpload(new File([blob], d.file.name));
      if (!read.text) throw new Error('There is no text in this file. It may be a scan.');
      const { width, height, margins, first, next } = read;
      const paper = read.kind === 'word' && read.hasPaper ? { width, height, margins, first, next } : null;
      await documentsAPI.edit(d._id, { content: generateJSON(read.text, textExtensions()), paper, seen: d.updatedAt });
      await load();
    });
  };
  return (
    <div className="-mt-6">
      {replacing && <NewFileForm id={d._id} seen={d.updatedAt} onSaved={load} onClose={() => setReplacing(false)} />}
      <DocumentBar
        name={<h1 className="truncate px-1.5 text-[16px] font-semibold leading-8">{d.name}</h1>}
        note={<>{[d.number, `version ${d.version || 1}`, fileSize(d.file.size)].join(', ')}{final && <Badge tone="good" dot>Final</Badge>}</>}
      >
        {final && d.canEdit && <button type="button" disabled={busy} onClick={() => run(async () => { await documentsAPI.reopen(d._id); await load(); }, 'You can change it again')} className="btn-quiet"><Unlock size={16} strokeWidth={1.5} /> Open for changes</button>}
        {editable && <button type="button" disabled={busy} onClick={() => run(async () => { await documentsAPI.final(d._id); await load(); }, 'The document is final')} className="btn-quiet"><Check size={16} strokeWidth={1.5} /> Mark as final</button>}
        {editable && <button type="button" disabled={busy} onClick={() => setReplacing(true)} className="btn-secondary"><Upload size={16} strokeWidth={1.5} /> New version</button>}
        <button type="button" onClick={() => openDocument(d)} className="btn-secondary"><Download size={16} strokeWidth={1.5} /> {canShow(d.file.type) ? 'Open' : 'Download'}</button>
        {canSend && <button type="button" disabled={busy} onClick={onSend} className={editable && canEdit(d.file.type) ? 'btn-secondary' : 'btn-primary'}><Send size={16} strokeWidth={1.5} /> Send</button>}
        {editable && canEdit(d.file.type) && <button type="button" disabled={busy} onClick={edit} className="btn-primary"><PencilLine size={16} strokeWidth={1.5} /> {busy ? 'One moment…' : 'Edit here'}</button>}
      </DocumentBar>
      <div className="-mx-5 flex flex-col bg-[#E3E8E5] md:-mx-8 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 p-4 md:p-6"><Preview document={d} /></div>
        <aside className="w-full shrink-0 bg-surface xl:min-h-[calc(100vh-108px)] xl:w-[300px] xl:border-l xl:border-line">{side}</aside>
      </div>
    </div>
  );
}
