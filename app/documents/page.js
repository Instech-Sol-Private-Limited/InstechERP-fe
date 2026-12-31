'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Copy, Plus, Trash2, Upload } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { shortDate } from '../../lib/people';
import { useAddParam } from '../../hooks/useTab';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../../components/Confirm';
import FileForm from '../../components/documents/FileForm';
import { FileIcon, Marks } from '../../components/documents/RecordDocuments';
import NewDocument from '../../components/documents/NewDocument';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, SearchInput, Segmented } from '../../components/ui';

export default function DocumentsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(() => documentsAPI.list());
  const [adding, setAdding] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('all');
  useAddParam(() => setAdding({}));

  // Other pages open this one with ?about=employee&record=…, and the gallery with ?template=…
  const [about, record, template, request] = ['about', 'record', 'template', 'request'].map((k) => params.get(k) || undefined);
  useEffect(() => {
    if (!about && !template) return;
    setAdding({ about, record, template, request });
    router.replace('/documents', { scroll: false });
  }, [about, record, template, request]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <LoadError what="the documents" onRetry={load} />;
  const label = Object.fromEntries((data?.areas || []).map((a) => [a.key, a.label]));
  const rows = (data?.documents || []).filter((d) => (area === 'all' || d.area === area) && `${d.name} ${d.number} ${d.recordName} ${d.templateName}`.toLowerCase().includes(query.trim().toLowerCase()));
  const used = data ? data.areas.filter((a) => data.documents.some((d) => d.area === a.key)) : [];
  const fresh = <button type="button" onClick={() => setAdding({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New document</button>;
  const remove = async (d) => {
    if (await confirm({ title: `Delete ${d.name}?`, body: 'This cannot be undone.' })) run(() => documentsAPI.delete(d._id), 'Deleted');
  };
  return (
    <>
      {adding && <NewDocument {...adding} onClose={() => setAdding(null)} />}
      {uploading && <FileForm info={data} onSaved={load} onClose={() => setUploading(false)} />}
      <PageHeader title="Documents" description="What you write from a template, and the files you upload" actions={<><button type="button" disabled={!data} onClick={() => setUploading(true)} className="btn-secondary"><Upload size={16} strokeWidth={1.5} /> Upload</button>{fresh}</>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search name or number" />
        {used.length > 1 && <Segmented label="Department" value={area} onChange={setArea} items={[['all', 'All'], ...used.map((a) => [a.key, a.label])]} />}
      </div>
      <Card flush>
        {!data ? <Loading /> : (
          <DataTable
            label="Documents"
            rows={rows}
            onOpen={(d) => router.push(`/documents/${d._id}`)}
            columns={[
              { label: 'Document', cell: (d) => <span className="flex items-center gap-3"><FileIcon document={d} /><span className="min-w-0"><span className="flex flex-wrap items-center gap-1.5 font-medium text-ink"><span className="break-words">{d.name}</span><Marks document={d} /></span><span className="block text-[13px] text-ink-3">{[d.number, d.recordName && !d.name.includes(d.recordName) && d.recordName].filter(Boolean).join(', ')}</span></span></span> },
              { label: 'Department', cell: (d) => label[d.area] || '—' },
              { label: 'Made by', wide: true, cell: (d) => d.createdBy?.name || '—' },
              { label: 'Last change', cell: (d) => shortDate(d.updatedAt) },
              { label: 'State', cell: (d) => (d.status === 'final' ? <Badge tone="good" dot>Final</Badge> : d.kind === 'file' ? <Badge>File</Badge> : <Badge tone="info" dot>Draft</Badge>) },
              { label: 'Sent', wide: true, cell: (d) => (d.sent ? `${d.sent}, ${d.seen} opened` : '—') },
            ]}
            actions={(d) => (
              <>
                <IconButton icon={Copy} label={`Copy ${d.name}`} disabled={busy || !label[d.area]} onClick={() => run(async () => router.push(`/documents/${(await documentsAPI.copy(d._id)).data.data._id}`), 'This is the copy')} />
                {d.canDelete && d.status === 'draft' && <IconButton icon={Trash2} label={`Delete ${d.name}`} disabled={busy} onClick={() => remove(d)} />}
              </>
            )}
            empty={<Empty title={data.documents.length ? 'No document matches' : 'No documents yet'} action={!data.documents.length && fresh}>{!data.documents.length && 'Choose a template, say who it is about, and the ERP fills in the names and dates.'}</Empty>}
          />
        )}
      </Card>
    </>
  );
}
