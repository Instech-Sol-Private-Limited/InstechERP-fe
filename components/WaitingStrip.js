'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useWaitingCounts } from '../contexts/WaitingContext';
import { plural } from '../lib/people';

const KINDS = [
  ['/bd?tab=today', (n) => `${plural(n, 'thing')} to do in BD`],
  ['/accounts?tab=clients', (n) => `${plural(n, 'client payment')} to confirm`],
  ['/accounts?tab=connects', (n) => `${plural(n, 'connects purchase')} to log`],
  ['/dashboard/approvals', (n) => `${n} to approve`],
  ['/management', (n) => `${plural(n, 'report or request', 'reports and requests')} to answer`],
  ['/meetings', (n) => `${plural(n, 'meeting')} to confirm`],
  ['/tasks', (n) => plural(n, 'task')],
  ['/portal?tab=requests', (n) => `${plural(n, 'question')} for you`],
  ['/hr?tab=asks', (n) => `${plural(n, 'request')} to HR`],
  ['/accounts?tab=asks', (n) => `${plural(n, 'request')} to Accounts`],
  ['/operations?tab=help', (n) => `${plural(n, 'request')} to Operations`],
  ['/email', (n) => plural(n, 'new email')],
];

// The first thing on every home page: what waits for this person anywhere in the ERP. Stays away when that is nothing.
// `except` leaves out what the page itself already lists.
export default function WaitingStrip({ className = '', except }) {
  const waiting = useWaitingCounts();
  const rows = KINDS.filter(([href]) => waiting[href] > 0 && href !== except);
  if (!rows.length) return null;
  return (
    <section aria-label="Waiting for you" className={`flex flex-wrap items-center gap-2 ${className}`}>
      <h2 className="mr-1 w-full text-ink-3 sm:w-auto">Waiting for you</h2>
      {rows.map(([href, text]) => (
        <Link key={href} href={href} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-2 bg-surface px-3 font-medium transition-colors hover:border-ink-3 sm:h-9">
          <span className="h-2 w-2 rounded-[2px] bg-brand-bright" aria-hidden="true" />
          {text(waiting[href])}
          <ArrowRight size={14} strokeWidth={1.5} className="text-ink-3" />
        </Link>
      ))}
    </section>
  );
}
