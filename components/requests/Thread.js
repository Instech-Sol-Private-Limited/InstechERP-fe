import Link from 'next/link';
import { Paperclip } from 'lucide-react';
import { DESK_NAMES } from '../../lib/requests';
import { formatMoment } from '../../lib/people';

// What was said about a request, oldest first.
// `staff` can open a file that came along; the employee has it under My documents.
export default function Thread({ request: r, staff }) {
  if (!r.messages.length) return null;
  return (
    <ul className="mt-2 space-y-2">
      {r.messages.map((m, i) => (
        <li key={i} className={`max-w-2xl rounded-lg px-3 py-2 ${m.side === 'staff' ? 'bg-canvas' : 'bg-brand-tint'}`}>
          <p className="text-[13px] text-ink-3">{m.by?.name || 'Former user'}{m.side === 'staff' && `, ${DESK_NAMES[r.desk]}`}, {formatMoment(m.at)}</p>
          {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
          {m.files?.map((f) => <Link key={f.document} href={staff ? `/documents/${f.document}` : '/portal?tab=documents'} className="link flex items-center gap-1.5 break-words"><Paperclip size={14} strokeWidth={1.75} className="shrink-0" /> {f.name}</Link>)}
          {m.link && <a href={m.link} target="_blank" rel="noreferrer" className="link break-all">Open link</a>}
        </li>
      ))}
    </ul>
  );
}
