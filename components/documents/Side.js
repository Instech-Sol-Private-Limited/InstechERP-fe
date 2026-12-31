import { ChevronDown } from 'lucide-react';

// A part of the column next to the text. It can be folded.
export default function Side({ title, note, children, open = true }) {
  return (
    <details open={open} className="group border-b border-line last:border-b-0">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-2 font-semibold hover:bg-canvas [&::-webkit-details-marker]:hidden">
        <span>{title}{note && <span className="block text-[13px] font-normal text-ink-3">{note}</span>}</span>
        <ChevronDown size={16} strokeWidth={1.75} className="shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-5 pt-1">{children}</div>
    </details>
  );
}
