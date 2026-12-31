'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Download, FileImage, FileSpreadsheet, FileText, Lock, Plus, Upload } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { canShow, isPicture, openFile } from '../../lib/documents/files';
import { formatDay, localToday, shortDate } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { Badge, IconButton, LoadError, Loading } from '../ui';
import FileForm from './FileForm';

export function FileIcon({ document: d }) {
  const type = d.file?.type;
  const Icon = isPicture(type) ? FileImage : ['xlsx', 'xls', 'csv'].includes(type) ? FileSpreadsheet : FileText;
  return <Icon size={18} strokeWidth={1.5} className="shrink-0 text-ink-3" />;
}
export const openDocument = (d) => openFile(() => documentsAPI.file(d._id), d.file.name).catch((err) => toast.error(err.message));

export function Marks({ document: d, state }) {
  const today = localToday();
  const soon = new Date(Date.now() + 30 * 86400000).toLocaleDateString('en-CA');
  return (
    <>
      {(d.pay || d.prices) && <Lock size={13} strokeWidth={2} aria-label={d.pay ? 'Holds a salary' : 'Holds prices'} className="shrink-0 text-ink-3" />}
      {d.expiresOn && d.expiresOn <= soon && <Badge tone={d.expiresOn < today ? 'bad' : 'warn'} dot>{d.expiresOn < today ? 'Ran out' : 'Valid until'} {formatDay(d.expiresOn).replace(/^\w+, /, '')}</Badge>}
      {state && d.status === 'final' && <Badge tone="good" dot>Final</Badge>}
      {d.team && <Badge tone="info">Developers too</Badge>}
    </>
  );
}

// The documents of one employee or project, with the button to add more.
export default function RecordDocuments({ about, record, name, write, onChanged }) {
  const { data, failed, load } = useRecords(() => documentsAPI.list({ about, record }));
  const [adding, setAdding] = useState(false);
  if (failed) return <LoadError what="the documents" onRetry={load} />;
  if (!data) return <Loading rows={2} />;
  const kinds = Object.fromEntries((data.categories[about] || []).map((c) => [c.key, c.label]));
  return (
    <div>
      {adding && <FileForm info={data} about={about} record={record} recordName={name} onSaved={() => { load(); onChanged?.(); }} onClose={() => setAdding(false)} />}
      <div className="mb-3 flex flex-wrap gap-2">
        {data.uploads.includes(about) && <button type="button" onClick={() => setAdding(true)} className="btn-secondary btn-sm"><Upload size={15} strokeWidth={1.75} /> Upload</button>}
        {write && <Link href={`/documents?about=${about}&record=${record}`} className="btn-quiet btn-sm"><Plus size={15} strokeWidth={1.75} /> Write one from a template</Link>}
      </div>
      {data.documents.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {data.documents.map((d) => (
            <li key={d._id} className="flex items-center gap-1 pr-2 transition-colors hover:bg-canvas">
              <Link href={`/documents/${d._id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
                <FileIcon document={d} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="break-words font-medium">{d.name}</span><Marks document={d} state /></span>
                  <span className="block text-[13px] text-ink-3">{[kinds[d.category] || d.templateName, d.version > 1 && `version ${d.version}`, `${d.updatedBy?.name || d.createdBy?.name || 'Former user'}, ${shortDate(d.updatedAt)}`].filter(Boolean).join(', ')}</span>
                </span>
              </Link>
              {d.file && <IconButton icon={Download} label={`${canShow(d.file.type) ? 'Open' : 'Download'} ${d.name}`} onClick={() => openDocument(d)} />}
            </li>
          ))}
        </ul>
      ) : <p className="rounded-lg bg-canvas px-4 py-5 text-ink-3">No documents yet.</p>}
    </div>
  );
}
