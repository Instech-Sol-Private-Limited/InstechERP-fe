import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

// The top of one document: its name, its state, and what can be done with it.
export default function DocumentBar({ name, note, children }) {
  return (
    <div className="-mx-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 md:-mx-8 md:px-5">
      <Link href="/documents" aria-label="All documents" title="All documents" className="btn-icon"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
      <div className="min-w-0 flex-1 basis-60">
        {name}
        <div className="flex flex-wrap items-center gap-2 px-1.5 text-[13px] text-ink-3">{note}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
