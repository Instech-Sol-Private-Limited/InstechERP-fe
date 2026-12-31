'use client';

import Link from 'next/link';
import { portalAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { dayText, isLate } from '../../lib/delivery';
import { Card, StatusBadge } from '../ui';

const SHOWN = 4;

// The project tasks to work on next, late ones first. Stays away when there are none.
export default function NextTasks() {
  const { data } = useRecords(portalAPI.work);
  const open = (data?.tasks || []).filter((t) => ['todo', 'in_progress'].includes(t.status)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  if (!open.length) return null;
  return (
    <Card title="Your work" description="Next to finish" action={<Link href="/portal?tab=work" className="link">{open.length > SHOWN ? `All ${open.length} tasks` : 'My work'}</Link>} flush>
      <ul className="divide-y divide-line border-t border-line">
        {open.slice(0, SHOWN).map((t) => {
          const late = isLate(t, data.today);
          return (
            <li key={t._id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
              <div className="min-w-0">
                <Link href={`/portal?tab=work&task=${t._id}`} className="stretch break-words font-medium">{t.title}</Link>
                <p className="text-[13px] text-ink-3">{t.project.name}{t.due && <>, <span className={late ? 'text-bad' : ''}>{late ? 'was due' : 'due'} {dayText(t.due)}</span></>}</p>
              </div>
              <StatusBadge status={t.status} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
