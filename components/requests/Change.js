import { StatusBadge } from '../ui';
import { hours } from '../../lib/requests';

// A corrected day: what was recorded, and what it becomes.
export default function Change({ request: r }) {
  const { status, checkIn, checkOut } = r.before || {};
  return (
    <dl className="mt-1 grid w-fit grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1">
      <dt className="text-[13px] text-ink-3">Recorded</dt>
      <dd className="flex flex-wrap items-center gap-2"><StatusBadge status={status || 'no_record'} />{(checkIn || checkOut) && <span className="text-ink-2">{hours(checkIn, checkOut)}</span>}</dd>
      <dt className="text-[13px] text-ink-3">{r.status === 'approved' ? 'Corrected' : 'Asked for'}</dt>
      <dd className="font-medium">{hours(r.checkIn, r.checkOut)}{r.halfDay && ', half day'}</dd>
    </dl>
  );
}
