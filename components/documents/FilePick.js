'use client';

import { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { ACCEPT, takeFile } from '../../lib/documents/files';
import { fileSize } from '../../lib/mail';

// Files that were chosen or dropped, already read: [{ name, size, data }].
export default function FilePick({ value, onChange, multiple = false, label = 'Choose a file, or drop it here', compact = false }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState('');
  const take = async (list) => {
    const chosen = [...list].slice(0, multiple ? 10 : 1);
    if (!chosen.length) return;
    setProblem('');
    try {
      const files = await Promise.all(chosen.map(takeFile));
      onChange(multiple ? [...value, ...files].slice(0, 10) : files);
    } catch (err) {
      setProblem(err.message || 'Could not read the file');
    }
  };
  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-2 space-y-1.5">
          {value.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex h-10 items-center gap-2 rounded-lg border border-line pl-3 text-[13px]">
              <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span><span className="shrink-0 text-ink-3">{fileSize(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(value.filter((x) => x !== f))} className="flex h-10 w-10 items-center justify-center text-ink-3 hover:text-ink"><X size={14} strokeWidth={1.75} /></button>
            </li>
          ))}
        </ul>
      )}
      {(multiple || !value.length) && (
        <button
          type="button" onClick={() => input.current.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 text-center font-medium transition-colors ${compact || value.length ? 'py-3' : 'py-8'} ${over ? 'border-brand bg-brand-tint' : 'border-line-2 hover:border-brand hover:bg-canvas'}`}
        >
          <FileUp size={18} strokeWidth={1.5} className="shrink-0 text-brand" /> {value.length ? 'Add another file' : label}
        </button>
      )}
      <input ref={input} type="file" hidden multiple={multiple} accept={ACCEPT} aria-label={label} onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      {problem && <p role="alert" className="mt-1.5 text-[13px] font-medium text-bad">{problem}</p>}
    </div>
  );
}
