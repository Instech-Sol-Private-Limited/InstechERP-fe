'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileUp, Lock, Pencil, Plus } from 'lucide-react';
import { docTemplatesAPI } from '../../../lib/api';
import { managesPaper } from '../../../lib/roles';
import { useAuth } from '../../../contexts/AuthContext';
import { usePaper } from '../../../hooks/usePaper';
import { useRecords } from '../../../hooks/useRecords';
import NewDocument from '../../../components/documents/NewDocument';
import { SheetPicture } from '../../../components/documents/Paper';
import UploadFile from '../../../components/documents/UploadFile';
import { Badge, Empty, LoadError, PageHeader, PageLoading, SearchInput, Segmented } from '../../../components/ui';

export default function TemplatesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { data, failed, load } = useRecords(docTemplatesAPI.list);
  const { paper } = usePaper('default');
  const [using, setUsing] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('all');
  if (failed) return <LoadError what="the templates" onRetry={load} />;
  if (!data || !paper) return <PageLoading />;
  const writes = data.areas.some((a) => a.canEdit);
  const found = data.templates.filter((t) => `${t.name} ${t.note}`.toLowerCase().includes(query.trim().toLowerCase()));
  const groups = data.areas.filter((a) => area === 'all' || a.key === area).map((a) => ({ ...a, rows: found.filter((t) => t.area === a.key) })).filter((a) => a.rows.length);
  return (
    <>
      {using && <NewDocument template={using} onClose={() => setUsing(null)} />}
      {uploading && <UploadFile wants="text" canText canPaper={managesPaper(user)} onClose={() => setUploading(false)} />}
      <PageHeader
        title="Templates"
        description="Choose one to write a document. Changing a template never changes documents that were made before"
        actions={writes && (
          <>
            <button type="button" onClick={() => setUploading(true)} className="btn-secondary"><FileUp size={16} strokeWidth={1.5} /> Upload Word or PDF</button>
            <Link href="/documents/templates/new" className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New template</Link>
          </>
        )}
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search templates" />
        {data.areas.length > 2 && <Segmented label="Department" value={area} onChange={setArea} items={[['all', 'All'], ...data.areas.map((a) => [a.key, a.label])]} />}
      </div>
      {!groups.length && <Empty title="No template matches" />}
      <div className="space-y-9">
        {groups.map((g) => (
          <section key={g.key}>
            <h2 className="mb-3 text-[16px] font-semibold">{g.label}</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 xl:grid-cols-5">
              {g.rows.map((t) => (
                <li key={t._id} className="group relative min-w-0">
                  <SheetPicture content={t.content} labels={data.labels} paper={t.letterhead === 'none' ? undefined : paper} className="rounded-lg border border-line shadow-card transition-[border-color,box-shadow] group-hover:border-brand group-hover:shadow-float" />
                  <div className="mt-2.5 flex items-start gap-1">
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setUsing(t._id)} className="stretch text-left font-medium">{t.name}</button>
                      {t.note && <p className="text-[13px] text-ink-3">{t.note}</p>}
                      {(t.pay || !t.standard) && <p className="mt-1 flex flex-wrap gap-1">{t.pay && <Badge><Lock size={11} strokeWidth={2} className="mr-1" /> Salary</Badge>}{!t.standard && <Badge>Your own</Badge>}</p>}
                    </div>
                    {t.canEdit && <button type="button" aria-label={`Edit ${t.name}`} title="Edit the template" onClick={() => router.push(`/documents/templates/${t._id}`)} className="btn-icon relative z-[1] -mr-1 -mt-1.5 shrink-0"><Pencil size={15} strokeWidth={1.5} /></button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
