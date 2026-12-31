'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Copy, FileText, Lock, Plus, Trash2 } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { shortDate } from '../../lib/people';
import { useAddParam } from '../../hooks/useTab';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../../components/Confirm';
import NewDocument from '../../components/documents/NewDocument';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, SearchInput, Segmented } from '../../components/ui';

export default function DocumentsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(documentsAPI.list);
  const [adding, setAdding] = useState(null);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('all');
  useAddParam(() => setAdding({}));

  // Other pages open this one with ?about=employee&record=…, and the gallery with ?template=…
  const [about, record, template] = ['about', 'record', 'template'].map((k) => params.get(k) || undefined);
  useEffect(() => {
    if (!about && !template) return;
    setAdding({ about, record, template });
    router.replace('/documents', { scroll: false });
  }, [about, record, template]); // eslint-disable-line react-hooks/exhaustive-deps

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
      <PageHeader title="Documents" description="Letters, contracts, proposals and forms, filled in from the ERP" actions={fresh} />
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
              { label: 'Document', cell: (d) => <span className="flex items-center gap-3"><FileText size={18} strokeWidth={1.5} className="shrink-0 text-ink-3" /><span className="min-w-0"><span className="flex items-center gap-1.5 font-medium text-ink"><span className="break-words">{d.name}</span>{d.pay && <Lock size={13} strokeWidth={2} aria-label="Holds a salary" className="shrink-0 text-ink-3" />}</span><span className="block text-[13px] text-ink-3">{d.number}</span></span></span> },
              { label: 'Department', cell: (d) => label[d.area] || '—' },
              { label: 'Made by', wide: true, cell: (d) => d.createdBy?.name || '—' },
              { label: 'Last change', cell: (d) => shortDate(d.updatedAt) },
              { label: 'State', cell: (d) => (d.status === 'final' ? <Badge tone="good" dot>Final</Badge> : <Badge tone="info" dot>Draft</Badge>) },
            ]}
            actions={(d) => (
              <>
                <IconButton icon={Copy} label={`Copy ${d.name}`} disabled={busy || !label[d.area]} onClick={() => run(async () => router.push(`/documents/${(await documentsAPI.copy(d._id)).data.data._id}`), 'This is the copy')} />
                {d.canEdit && d.status === 'draft' && <IconButton icon={Trash2} label={`Delete ${d.name}`} disabled={busy} onClick={() => remove(d)} />}
              </>
            )}
            empty={<Empty title={data.documents.length ? 'No document matches' : 'No documents yet'} action={!data.documents.length && fresh}>{!data.documents.length && 'Choose a template, say who it is about, and the ERP fills in the names and dates.'}</Empty>}
          />
        )}
      </Card>
    </>
  );
}
