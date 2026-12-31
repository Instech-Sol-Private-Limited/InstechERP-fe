'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { openFile } from '../../lib/documents/files';
import { errorText, formatMoment } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import SidePanel from '../SidePanel';
import { Badge, IconButton, LoadError, Loading } from '../ui';

// Every version of a document: who worked on it and when. One can be looked at, or brought back.
export default function History({ id, onShow, onRestore, onClose }) {
  const { data, failed, load } = useRecords(() => documentsAPI.versions(id));
  const [busy, setBusy] = useState(false);
  const show = async (v) => {
    setBusy(true);
    try {
      onShow((await documentsAPI.version(id, v.number)).data.data);
    } catch (err) {
      toast.error(errorText(err, 'Could not open this version'));
    }
    setBusy(false);
  };
  return (
    <SidePanel title="History" onClose={onClose}>
      {failed ? <LoadError what="the history" onRetry={load} /> : !data ? <Loading /> : (
        <>
          <p className="mb-4 text-ink-2">Everybody who works on it makes a new version. Going back makes one too, so nothing gets lost.</p>
          <ol className="divide-y divide-line rounded-lg border border-line">
            {data.versions.map((v, i) => (
              <li key={v._id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">Version {v.number}{i === 0 && <Badge tone="good" dot>Now</Badge>}</p>
                  <p className="text-[13px] text-ink-2">{v.by?.name || 'Former user'}, {formatMoment(v.updatedAt)}</p>
                  {(v.note || v.file) && <p className="break-words text-[13px] text-ink-3">{[v.note, v.file?.name].filter(Boolean).join(', ')}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {v.kind === 'file' ? <IconButton icon={Download} label={`Open version ${v.number}`} onClick={() => openFile(() => documentsAPI.versionFile(id, v.number), v.file.name).catch((err) => toast.error(err.message))} /> : i > 0 && <button type="button" disabled={busy} onClick={() => show(v)} className="btn-secondary btn-sm">Look</button>}
                  {i > 0 && data.canRestore && <button type="button" disabled={busy} onClick={() => onRestore(v.number)} className="btn-quiet btn-sm">Go back</button>}
                </div>
              </li>
            ))}
            {!data.versions.length && <li className="px-4 py-5 text-ink-3">The history starts with the next change.</li>}
          </ol>
        </>
      )}
    </SidePanel>
  );
}
