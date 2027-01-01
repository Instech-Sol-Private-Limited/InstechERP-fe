'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, IconButton } from '../ui';

export const when = (value, seconds = false) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', ...(seconds && { second: '2-digit' }) });

export const ACTIONS = {
  created: ['good', 'Added'], changed: ['info', 'Changed'], deleted: ['bad', 'Deleted'], restored: ['good', 'Restored'], signed_in: ['plain', 'Signed in'],
  sign_in_failed: ['warn', 'Sign-in failed'], signed_out_others: ['plain', 'Signed out elsewhere'], flushed: ['bad', 'ERP emptied'],
};
export const ActionBadge = ({ action }) => <Badge tone={ACTIONS[action]?.[0]} dot>{ACTIONS[action]?.[1] || action}</Badge>;
export const who = (entry) => entry.byName || (entry.action === 'sign_in_failed' ? 'Nobody signed in' : 'The ERP itself');

export const nameOf = (item, kind) => [item.label, item.about].filter(Boolean).join(' · ') || kind;
export const summary = (entry) => {
  const names = entry.items.slice(0, 2).map((i) => nameOf(i, '')).filter(Boolean).join(', ');
  const more = entry.count > 2 ? ` and ${entry.count - 2} more` : '';
  return entry.count > 2 && !names ? `${entry.count} records` : `${names}${more}`;
};

export const Facts = ({ rows }) => (
  <dl className="space-y-3">
    {rows.filter(([, value]) => value).map(([label, value], i) => (
      <div key={`${label} ${i}`} className="grid grid-cols-[130px_minmax(0,1fr)] gap-3"><dt className="text-ink-3">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>
    ))}
  </dl>
);

export function Days({ filters, set }) {
  return (
    <>
      <input type="date" aria-label="From" title="From" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} className="input sm:w-40" />
      <input type="date" aria-label="Until" title="Until" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} className="input sm:w-40" />
    </>
  );
}

export function Pages({ data, setPage, what }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3 text-[13px] text-ink-3">
      <span>{data.total.toLocaleString('en')} {what}{data.pages > 1 && `, page ${data.page} of ${data.pages.toLocaleString('en')}`}</span>
      {data.pages > 1 && (
        <span className="flex gap-1">
          <IconButton icon={ChevronLeft} label="Newer" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)} />
          <IconButton icon={ChevronRight} label="Older" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)} />
        </span>
      )}
    </div>
  );
}
