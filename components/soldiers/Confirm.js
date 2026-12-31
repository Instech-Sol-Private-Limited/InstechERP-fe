'use client';

import { soldiersAPI } from '../../lib/api';
import { LEARNED } from '../../lib/soldiers';
import { formatDay } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { Card, Empty, LoadError, Loading, Person } from '../ui';

const KIND = Object.fromEntries(LEARNED);

// What people in the team learned or taught. It gives points once their manager confirms it.
export default function Confirm() {
  const { data, failed, busy, load, run } = useRecords(soldiersAPI.waiting);
  const answer = async (w, ok) => {
    await run(() => soldiersAPI.answer(w._id, ok), ok ? `Confirmed for ${w.name}` : `${w.name} is told that it was not confirmed`);
    window.dispatchEvent(new Event('soldiers-changed'));
  };
  if (failed && !data) return <LoadError onRetry={load} />;
  return (
    <Card title="Learned by your team" description="They get the points once you confirm it" flush>
      {!data ? <Loading /> : !data.length ? <Empty title="Nothing to confirm" /> : (
        <ul className="divide-y divide-line">
          {data.map((w) => (
            <li key={w._id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
              <div className="w-full sm:w-56"><Person name={w.name} detail={w.job} /></div>
              <div className="min-w-0 flex-1 basis-60"><p className="break-words font-medium">{w.text}</p><p className="text-[13px] text-ink-3">{(KIND[w.kind] || '').replace('I taught a colleague something', 'Taught a colleague')}, {formatDay(w.day)}</p></div>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => answer(w, false)} className="btn-secondary">Not confirmed</button>
                <button type="button" disabled={busy} onClick={() => answer(w, true)} className="btn-primary">Confirm</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
