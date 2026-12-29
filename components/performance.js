import { formatMonth } from '../lib/people';
import { Badge, Blocks } from './ui';

export const RATINGS = ['Needs work', 'Below expectations', 'Meets expectations', 'Very good', 'Excellent'];

// One reviewed month, for the manager and for the employee's portal.
export function Review({ review: r, showShared = false }) {
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">{formatMonth(r.month)}{r.rating && <span className="font-normal text-ink-2">, {r.rating} of 5, {RATINGS[r.rating - 1].toLowerCase()}</span>}</p>
        <span className="flex items-center gap-3">
          {showShared && <Badge>{r.shared ? 'Shared with them' : 'Not shared'}</Badge>}
          {r.score !== null && <Blocks value={r.score} label="KPI score" />}
        </span>
      </div>
      {!!r.results.length && (
        <dl className="mt-3 grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
          {r.results.map((k) => (
            <div key={k.kpi} className="flex justify-between gap-4">
              <dt className="min-w-0 break-words text-ink-2">{k.name}</dt>
              <dd className={`shrink-0 ${k.achieved === 100 ? 'text-brand' : 'text-ink'}`}>{k.value} <span className="text-ink-3">{k.better === 'lower' ? 'max' : 'of'} {k.target} {k.unit}</span></dd>
            </div>
          ))}
        </dl>
      )}
      {r.comment && <p className="mt-2 break-words text-ink-2">{r.comment}</p>}
    </li>
  );
}
