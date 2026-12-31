'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { aiAPI } from '../../lib/api';
import { shortDate } from '../../lib/people';
import { Direction } from '../ai/CompanyAnalysis';

// The last verdict of the AI in a few lines. Nothing at all while the AI is off.
export default function Analysis() {
  const [data, setData] = useState(null);
  useEffect(() => { aiAPI.analysis().then((res) => setData(res.data.data)).catch(() => {}); }, []);
  if (!data?.ready || !data.on) return null;
  const now = data.list[0];
  return (
    <section aria-label="Analysis" className="card flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
      <div className="min-w-0 flex-1 basis-80">
        {now ? <><div className="flex flex-wrap items-center gap-3"><Direction value={now.direction} /><span className="text-[13px] text-ink-3">{shortDate(now.createdAt)}</span></div><p className="mt-2 line-clamp-3 max-w-3xl">{now.summary}</p></> : <p>Is the company moving in the right direction? Claude can read these figures and tell you what they mean.</p>}
      </div>
      <Link href="/founder?tab=analysis" className="btn-secondary">{now ? 'Why, and what to do' : 'Make an analysis'}</Link>
    </section>
  );
}
