'use client';

import Link from 'next/link';
import { ArrowLeft, Search, X } from 'lucide-react';
import { statusLabel, statusTone } from '../lib/people';

const cx = (...parts) => parts.filter(Boolean).join(' ');

export function PageHeader({ title, description, actions, back }) {
  return (
    <header className="mb-6">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-ink-3 transition-colors hover:text-ink">
          <ArrowLeft size={14} strokeWidth={1.5} /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-normal leading-9 tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-ink-3">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ title, description, action, children, flush = false, className = '' }) {
  return (
    <section className={cx('card min-w-0', flush && 'overflow-hidden', className)}>
      {(title || action) && (
        <div className={cx('flex flex-wrap items-center justify-between gap-3 px-5 pt-4', flush && 'pb-3')}>
          <div className="min-w-0">
            {title && <h2 className="text-base leading-6">{title}</h2>}
            {description && <p className="text-[13px] text-ink-3">{description}</p>}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

// Key figures share one surface, so they read as a single line of numbers.
export function Stats({ children, columns = 4 }) {
  const grid = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }[columns];
  return <dl className={cx('card grid grid-cols-2 gap-px overflow-hidden bg-line', grid)}>{children}</dl>;
}

export function Stat({ label, value, note, href, tone, className = '' }) {
  return (
    <div className={cx('relative min-w-0 bg-surface px-5 py-4', href && 'transition-colors hover:bg-canvas', className)}>
      <dt className="text-[13px] text-ink-3">{href ? <Link href={href} className="stretch">{label}</Link> : label}</dt>
      <dd className={cx('mt-1 break-words text-xl font-medium leading-7 lg:text-2xl lg:leading-8', tone === 'bad' && 'text-bad')}>{value}</dd>
      {note && <dd className="mt-0.5 text-[13px] text-ink-3">{note}</dd>}
    </div>
  );
}

const TONES = {
  good: ['bg-brand-tint text-brand', 'bg-brand-bright'],
  warn: ['bg-warn-tint text-warn', 'bg-[#D39A2D]'],
  bad: ['bg-bad-tint text-bad', 'bg-[#CF5B49]'],
  info: ['bg-info-tint text-info', 'bg-[#6C86C2]'],
  plain: ['bg-ink/5 text-ink-2', 'bg-ink-3/60'],
};
export function Badge({ tone = 'plain', dot = false, children }) {
  const [box, mark] = TONES[tone] || TONES.plain;
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium', box)}>
      {dot && <span className={cx('h-1.5 w-1.5 rounded-[2px]', mark)} aria-hidden="true" />}
      {children}
    </span>
  );
}
export const StatusBadge = ({ status }) => <Badge tone={statusTone(status)} dot>{statusLabel(status)}</Badge>;

// Progress drawn with the square from the Instech logo, ten blocks to a hundred percent.
export function Blocks({ value = 0, label = 'Progress', className = '' }) {
  const percent = Math.min(Math.max(Number(value) || 0, 0), 100);
  const filled = percent > 0 ? Math.max(Math.round(percent / 10), 1) : 0;
  return (
    <span className={cx('inline-flex flex-wrap items-center gap-x-2', className)} role="img" aria-label={`${label}: ${percent}%`}>
      <span className="flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={cx('h-2 w-2 rounded-[2px]', i < filled ? 'bg-brand-bright' : 'bg-line')} />
        ))}
      </span>
      <span className="w-9 text-right text-[13px] text-ink-2" aria-hidden="true">{percent}%</span>
    </span>
  );
}

export function Avatar({ name, dark = false }) {
  const letters = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return (
    <span aria-hidden="true" className={cx('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-medium', dark ? 'bg-white/10 text-paper' : 'bg-ink/5 text-ink-2')}>
      {letters}
    </span>
  );
}

export function Person({ name, detail }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-ink">{name}</span>
        {detail && <span className="block truncate text-[13px] text-ink-3">{detail}</span>}
      </span>
    </span>
  );
}

export const Empty = ({ title, children, action }) => (
  <div className="px-6 py-12 text-center">
    <p className="font-medium text-ink">{title}</p>
    {children && <p className="mx-auto mt-1 max-w-sm text-ink-3">{children}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const LoadError = ({ what = 'this page', onRetry }) => (
  <div className="card">
    <Empty title={`Could not load ${what}`} action={<button type="button" onClick={onRetry} className="btn-secondary">Try again</button>}>
      Check your connection. Nothing you saved is lost.
    </Empty>
  </div>
);

const Bone = ({ className }) => <div className={cx('animate-pulse rounded-lg bg-ink/5', className)} />;
export const PageLoading = () => (
  <div className="animate-late space-y-6" role="status" aria-label="Loading">
    <Bone className="h-9 w-56" />
    <Bone className="h-24" />
    <Bone className="h-72" />
  </div>
);
export const Loading = ({ rows = 4 }) => (
  <div className="animate-late space-y-3 p-5" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <Bone key={i} className="h-9" />)}
  </div>
);

// `columns`: { label, cell(row), right }. The first column names the row.
export function DataTable({ columns, rows, actions, rowKey = (r) => r._id, empty, label }) {
  if (!rows.length) return empty || null;
  return (
    <div className="overflow-x-auto">
      <table className="data-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((c) => <th key={c.label} scope="col" className={c.right ? 'right' : ''}>{c.label}</th>)}
            {actions && <th scope="col" className="actions"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => {
                const value = c.cell(row);
                return <td key={c.label} data-label={c.label} className={cx(c.right && 'right', value === '—' && 'nothing')}>{value}</td>;
              })}
              {actions && <td className="actions"><span className="relative inline-flex items-center gap-1">{actions(row)}</span></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// `items`: [id, label, count?]
export function Tabs({ items, value, onChange, label = 'Sections', className = '' }) {
  return (
    <nav aria-label={label} className={cx('-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0', className)}>
      <div className="flex min-w-max gap-5 border-b border-line">
        {items.map(([id, text, count]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={value === id ? 'page' : undefined}
            className={cx('-mb-px h-10 border-b-2 transition-colors', value === id ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-3 hover:text-ink')}
          >
            {text}
            {count !== undefined && <span className="ml-1.5 text-[13px] text-ink-3">{count}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function Segmented({ items, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-ink/5 p-0.5">
      {items.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cx('h-8 whitespace-nowrap rounded-md px-3 text-[13px] transition-colors', value === id ? 'bg-surface font-medium text-ink shadow-card' : 'text-ink-3 hover:text-ink')}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, className = '' }) {
  return (
    <div className={cx('relative w-full sm:w-72', className)}>
      <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="input pl-9 [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 hover:text-ink">
          <X size={14} strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('btn-icon', className)} {...props}>
      <Icon size={16} strokeWidth={1.5} />
    </button>
  );
}

// A ranked list: the value is written out, the bar only shows the proportion.
export function BarList({ rows, format, empty = 'Nothing recorded yet' }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!max) return <p className="py-8 text-center text-ink-3">{empty}</p>;
  return (
    <ul className="space-y-4">
      {[...rows].sort((a, b) => b.value - a.value).map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="truncate text-ink-2">{r.label}</span>
            <span className="shrink-0 font-medium">{format(r.value)}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-sm bg-ink/5"><div className="h-full rounded-sm bg-brand" style={{ width: `${Math.max((r.value / max) * 100, 1)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
