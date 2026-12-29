'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { hrAPI } from '../../lib/api';
import { formatDay, formatMoment } from '../../lib/people';
import { Badge, Card } from '../ui';

const SHOWN = 6;

// What HR has to act on. Stays away when there is nothing.
export default function Attention() {
  const [items, setItems] = useState([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    hrAPI.attention().then((res) => setItems(res.data.data)).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <Card title="Needs your attention" action={items.length > SHOWN && <button type="button" onClick={() => setAll((v) => !v)} className="link">{all ? 'Show fewer' : `Show all ${items.length}`}</button>} flush>
      <ul className="divide-y divide-line border-t border-line">
        {(all ? items : items.slice(0, SHOWN)).map((i, n) => (
          <li key={`${i.href} ${n}`} className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-canvas">
            <div className="min-w-0"><Link href={i.href} className="stretch break-words font-medium">{i.title}</Link><p className="text-[13px] text-ink-3">{[i.detail, i.at ? formatMoment(i.at) : i.day && formatDay(i.day)].filter(Boolean).join(', ')}</p></div>
            {i.late && <Badge tone="bad" dot>Overdue</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
