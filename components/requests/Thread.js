import { DESK_NAMES } from '../../lib/requests';
import { formatMoment } from '../../lib/people';

// What was said about a request, oldest first.
export default function Thread({ request: r }) {
  if (!r.messages.length) return null;
  return (
    <ul className="mt-2 space-y-2">
      {r.messages.map((m, i) => (
        <li key={i} className={`max-w-2xl rounded-lg px-3 py-2 ${m.side === 'staff' ? 'bg-canvas' : 'bg-brand-tint'}`}>
          <p className="text-[13px] text-ink-3">{m.by?.name || 'Former user'}{m.side === 'staff' && `, ${DESK_NAMES[r.desk]}`}, {formatMoment(m.at)}</p>
          {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
          {m.link && <a href={m.link} target="_blank" rel="noreferrer" className="link break-all">Open link</a>}
        </li>
      ))}
    </ul>
  );
}
