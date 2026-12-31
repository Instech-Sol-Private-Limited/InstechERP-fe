import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { formatMoment, plural } from '../../lib/people';
import { Card } from '../ui';

// The messages and tasks that go from one department to the next, each with its switch.
export default function Flows({ groups, list, onToggle }) {
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Card key={g.name} title={g.name} description={g.about} flush>
          <ul className="divide-y divide-line border-t border-line">
            {g.rows.map((row) => {
              const a = list.find((x) => x.flow === row.key);
              return a && (
                <li key={row.key} className="flex items-start justify-between gap-5 px-5 py-3.5">
                  <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6">
                    <div className="min-w-0">
                      <Link href={`/dashboard/automations/${a._id}`} className="break-words font-medium hover:underline">{a.name}</Link>
                      <p className="break-words text-[13px] text-ink-2">{row.description}</p>
                      {a.runCount > 0 && <p className="text-[13px] text-ink-3">Ran {plural(a.runCount, 'time')}, last on {formatMoment(a.lastRunAt)}</p>}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 self-center text-[13px] text-ink-2 lg:mt-0"><span>{row.from}</span><ArrowRight size={14} strokeWidth={1.75} aria-label="to" className="shrink-0 text-brand" /><span>{row.to}</span></p>
                  </div>
                  <label className="flex w-12 shrink-0 cursor-pointer items-center gap-2 pt-0.5 text-[13px] text-ink-2"><input type="checkbox" checked={a.enabled} aria-label={`${a.name} is on`} onChange={() => onToggle(a)} /> {a.enabled ? 'On' : 'Off'}</label>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
