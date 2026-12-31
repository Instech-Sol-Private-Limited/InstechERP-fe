'use client';

import toast from 'react-hot-toast';
import { FileText } from 'lucide-react';
import { myDocumentsAPI } from '../../lib/api';
import { canShow, openFile, typeOf } from '../../lib/documents/files';
import { fileSize } from '../../lib/mail';
import { shortDate } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { WANTED } from '../../lib/requests';
import FilePick from '../documents/FilePick';
import RecordForm from '../RecordForm';
import { Badge, Card, LoadError, Loading } from '../ui';

const open = (request, name) => openFile(request, name).catch((err) => toast.error(err.message));

export function FileRow({ title, detail, note, file, fresh, onOpen }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
        <FileText size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-3" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium"><span className="break-words">{title}</span>{fresh && <Badge tone="info" dot>New</Badge>}</p>
          <p className="text-[13px] text-ink-3">{detail}</p>
          {note && <p className="mt-1 whitespace-pre-wrap break-words text-ink-2">{note}</p>}
        </div>
      </div>
      <button type="button" onClick={onOpen} className="btn-secondary btn-sm">{!file || canShow(typeOf(file)) ? 'Open' : 'Download'}</button>
    </li>
  );
}

// What HR and Accounts sent, and what the person handed in.
export default function MyDocuments({ adding, setAdding }) {
  const { data, failed, load } = useRecords(myDocumentsAPI.list);
  if (failed) return <LoadError what="your documents" onRetry={load} />;
  if (!data) return <Loading />;
  const show = async (d) => {
    await open(() => myDocumentsAPI.sentFile(d._id), d.file);
    if (!d.openedAt) load(true);
  };
  return (
    <div className="space-y-6">
      {adding && (
        <RecordForm
          title="Upload a document"
          description="HR gets it. A newer CNIC, photo or CV takes the place of the one before"
          submitLabel="Upload"
          initial={{ category: 'cnic', files: [] }}
          onClose={() => setAdding(false)}
          onSave={async ({ category, files }) => {
            if (!files.length) throw new Error('Choose a file first.');
            await myDocumentsAPI.give({ desk: 'hr', category, file: { name: files[0].name, data: files[0].data } });
            toast.success('HR has it now');
            load();
          }}
          sections={[{ fields: [
            { name: 'category', label: 'What kind', wide: true, options: WANTED },
            { name: 'files', wide: true, render: (f, set) => <FilePick value={f.files} onChange={(files) => set({ files })} /> },
          ] }]}
        />
      )}
      <Card title="Sent to you" flush>
        {data.sent.length ? <ul className="divide-y divide-line">{data.sent.map((d) => <FileRow key={d._id} title={d.name} file={d.file} fresh={!d.openedAt} note={d.message} detail={[`${d.by || 'Former user'}, ${shortDate(d.at)}`, fileSize(d.size)].join(', ')} onOpen={() => show(d)} />)}</ul> : <p className="px-5 py-6 text-ink-3">Letters and other documents from HR and Accounts appear here.</p>}
      </Card>
      <Card title="What you handed in" flush>
        {data.given.length ? <ul className="divide-y divide-line">{data.given.map((d) => <FileRow key={d._id} title={d.name} file={d.file} detail={`${d.kind}, ${shortDate(d.at)}`} onOpen={() => open(() => myDocumentsAPI.givenFile(d._id), d.file)} />)}</ul> : <p className="px-5 py-6 text-ink-3">Nothing yet.</p>}
      </Card>
    </div>
  );
}

export function ProjectFiles({ id }) {
  const { data } = useRecords(() => myDocumentsAPI.project(id));
  if (!data?.length) return null;
  return <Card title="Files" flush><ul className="divide-y divide-line">{data.map((d) => <FileRow key={d._id} title={d.name} file={d.file.name} detail={`${fileSize(d.file.size)}, ${shortDate(d.updatedAt)}`} onOpen={() => open(() => myDocumentsAPI.projectFile(id, d._id), d.file.name)} />)}</ul></Card>;
}
