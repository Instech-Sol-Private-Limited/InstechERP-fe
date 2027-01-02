'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatDay, formatMoment } from '../lib/people';
import { Badge, Card } from './ui';

const SHOWN = 6;

// "Waiting for Ali since" and "answer by" run on into the date.
const lineOf = (i) => {
  const when = i.at ? formatMoment(i.at) : i.day && formatDay(i.day);
  return [i.detail, when].filter(Boolean).join(/ (since|by|for|of|on|before|until)$/.test(i.detail || '') ? ' ' : ', ');
};

// What a department has to act on: [{ title, detail, day, at, href, late, mark }]. Stays away when there is nothing.
export default function AttentionList({ items, title = 'Needs your attention', description, action }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <Card title={title} description={description} action={(items.length > SHOWN || action) && <>{items.length > SHOWN && <button type="button" onClick={() => setAll((v) => !v)} className="link">{all ? 'Show fewer' : `Show all ${items.length}`}</button>}{action}</>} flush>
      <ul className="divide-y divide-line border-t border-line">
        {(all ? items : items.slice(0, SHOWN)).map((i, n) => (
          <li key={`${i.href} ${n}`} className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-canvas">
            <div className="min-w-0"><Link href={i.href} className="stretch break-words font-medium">{i.title}</Link><p className="text-[13px] text-ink-3">{lineOf(i)}</p></div>
            {(i.mark || i.late) && <Badge tone="bad" dot>{i.mark || 'Overdue'}</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
