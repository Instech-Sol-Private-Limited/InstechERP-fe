'use client';

import { useEffect, useState } from 'react';
import { FileUp, SlidersHorizontal, Trash2 } from 'lucide-react';
import { letterheadsAPI } from '../../../lib/api';
import { shortDate } from '../../../lib/people';
import { useAddParam } from '../../../hooks/useTab';
import { loadPaper } from '../../../hooks/usePaper';
import { useRecords } from '../../../hooks/useRecords';
import { useConfirm } from '../../../components/Confirm';
import { SheetPicture } from '../../../components/documents/Paper';
import UploadFile, { Margins, SAMPLE, drawable } from '../../../components/documents/UploadFile';
import SidePanel from '../../../components/SidePanel';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading } from '../../../components/ui';

function useLook(letterhead) {
  const [paper, setPaper] = useState(null);
  useEffect(() => {
    let current = true;
    loadPaper(letterhead).then((p) => current && setPaper(p)).catch(() => {});
    return () => { current = false; };
  }, [letterhead._id, letterhead.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  return paper;
}

function Adjust({ letterhead, onSave, onClose }) {
  const paper = useLook(letterhead);
  const [form, setForm] = useState({ name: letterhead.name, margins: letterhead.margins });
  return (
    <SidePanel title={`Adjust ${letterhead.name}`} onClose={onClose} footer={(leave) => <button type="button" disabled={!form.name.trim()} onClick={async () => { if (await onSave({ name: form.name, margins: drawable(form.margins) })) leave(); }} className="btn-primary">Save changes</button>}>
      <div className="space-y-5">
        <label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">Name</span><input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" /></label>
        <Margins value={form.margins} onChange={(margins) => setForm({ ...form, margins })} />
        {paper && <SheetPicture content={SAMPLE} paper={{ ...paper, margins: drawable(form.margins) }} className="rounded-lg border border-line shadow-card" />}
      </div>
    </SidePanel>
  );
}

function Letterhead({ letterhead: l, canUpload, busy, onAdjust, onDefault, onRemove }) {
  const paper = useLook(l);
  return (
    <li className="min-w-0">
      {paper ? <SheetPicture paper={paper} className="rounded-lg border border-line shadow-card" /> : <div className="animate-pulse rounded-lg bg-ink/5" style={{ aspectRatio: `${l.width} / ${l.height}` }} />}
      <div className="mt-2.5 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium">{l.name}</p>
          <p className="text-[13px] text-ink-3">{[l.kind === 'word' ? 'Word' : 'PDF', l.uploadedBy?.name, shortDate(l.createdAt)].filter(Boolean).join(', ')}</p>
          <div className="mt-1.5">{l.isDefault ? <Badge tone="good" dot>Company letterhead</Badge> : canUpload && <button type="button" disabled={busy} onClick={onDefault} className="link text-left">Make it the company letterhead</button>}</div>
        </div>
        {canUpload && <><IconButton icon={SlidersHorizontal} label={`Adjust ${l.name}`} onClick={onAdjust} /><IconButton icon={Trash2} label={`Remove ${l.name}`} disabled={busy} onClick={onRemove} /></>}
      </div>
    </li>
  );
}

export default function LetterheadPage() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(letterheadsAPI.list);
  const [uploading, setUploading] = useState(false);
  const [adjusting, setAdjusting] = useState(null);
  useAddParam(() => setUploading(true), !!data?.canUpload);
  if (failed) return <LoadError what="the letterheads" onRetry={load} />;
  if (!data) return <PageLoading />;
  const upload = data.canUpload && <button type="button" onClick={() => setUploading(true)} className="btn-primary"><FileUp size={16} strokeWidth={1.5} /> Upload Word or PDF</button>;
  const remove = async (l) => {
    if (await confirm({ title: `Remove ${l.name}?`, body: l.isDefault ? 'New documents and drafts get empty paper until you choose another one. Final documents keep it.' : 'Documents that were written on it keep it.', action: 'Remove' })) run(() => letterheadsAPI.delete(l._id), 'Removed');
  };
  return (
    <>
      {uploading && <UploadFile canPaper canText onSaved={load} onClose={() => setUploading(false)} />}
      {adjusting && <Adjust letterhead={adjusting} onClose={() => setAdjusting(null)} onSave={(form) => run(() => letterheadsAPI.update(adjusting._id, form), 'Saved')} />}
      <PageHeader title="Letterhead" description="The company's own paper. Only HR, admins and the Operations Manager can write on it" actions={upload} />
      {data.letterheads.length ? (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
          {data.letterheads.map((l) => <Letterhead key={l._id} letterhead={l} canUpload={data.canUpload} busy={busy} onAdjust={() => setAdjusting(l)} onDefault={() => run(() => letterheadsAPI.update(l._id, { isDefault: true }), `${l.name} is the company letterhead now`)} onRemove={() => remove(l)} />)}
        </ul>
      ) : <Card><Empty title="No letterhead yet" action={upload}>Upload the Word or PDF file with your logo and address. Until then documents are written on empty paper.</Empty></Card>}
    </>
  );
}
