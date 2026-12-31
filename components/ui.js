'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowLeft, Search, X } from 'lucide-react';
import { usePictures } from '../contexts/PicturesContext';
import { useShell } from '../contexts/ShellContext';
import { statusLabel, statusTone } from '../lib/people';

const cx = (...parts) => parts.filter(Boolean).join(' ');

// The band above the page already names it (AppShell), so a page only adds its buttons there and a hint below.
// A record that was opened from a list has `back`: its own name is the title, in the page.
export function PageHeader({ title, description, actions, back }) {
  const shell = useShell();
  const inside = !!back || !shell;
  const setInside = shell?.setInside;
  useEffect(() => {
    if (!inside || !setInside) return undefined;
    setInside(true);
    return () => setInside(false);
  }, [inside, setInside]);
  if (!inside) {
    return (
      <>
        {actions && shell.slot && createPortal(actions, shell.slot)}
        {description && !shell.home && <p className="mb-6 max-w-3xl text-ink-2">{description}</p>}
      </>
    );
  }
  return (
    <header className="mb-8">
      {back && (
        <Link href={back.href} className="-ml-2 mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 font-medium text-ink-2 transition-colors hover:bg-canvas hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.75} /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="break-words text-[28px] leading-tight md:text-[34px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-ink-2">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ title, description, action, children, flush = false, className = '' }) {
  return (
    <section className={cx('flat min-w-0', className)}>
      {(title || action) && (
        <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-5 pb-2">
          <div className="min-w-0">
            {title && <h2 className="text-[18px] leading-6">{title}</h2>}
            {description && <p className="mt-0.5 text-[14px] text-ink-3">{description}</p>}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={flush ? 'flush' : cx('px-5 pb-2', (title || action) && 'pt-5')}>{children}</div>
    </section>
  );
}

// Key figures in one line, without boxes.
export function Stats({ children, columns = 4 }) {
  const grid = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }[columns];
  return <dl className={cx('grid grid-cols-2 gap-x-6 gap-y-6 pb-2 lg:gap-x-10', grid)}>{children}</dl>;
}

export function Stat({ label, value, note, href, tone, className = '' }) {
  return (
    <div className={cx('group relative min-w-0', className)}>
      <dt className="text-[14px] text-ink-2">{href ? <Link href={href} className="stretch underline-offset-4 group-hover:underline">{label}</Link> : label}</dt>
      <dd className={cx('mt-0.5 break-words text-[24px] font-medium leading-8 tracking-[-.03em] lg:text-[30px] lg:leading-10', tone === 'bad' && 'text-bad')}>{value}</dd>
      {note && <dd className="mt-0.5 text-[14px] text-ink-3">{note}</dd>}
    </div>
  );
}

const TONES = {
  good: ['bg-brand-tint', 'text-brand'],
  warn: ['bg-warn-tint', 'text-warn'],
  bad: ['bg-bad-tint', 'text-bad'],
  info: ['bg-info-tint', 'text-info'],
  plain: ['bg-canvas', 'text-ink-2'],
};
// With `dot` it is the state of something, without it a small label.
export function Badge({ tone = 'plain', dot = false, children }) {
  const [box, text] = TONES[tone] || TONES.plain;
  if (dot) return <span className={cx('inline-flex items-center gap-2 whitespace-nowrap font-medium', text)}><span className="h-2 w-2 shrink-0 rounded-[3px] bg-current" aria-hidden="true" />{children}</span>;
  return <span className={cx('inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-[13px] font-medium', box, text)}>{children}</span>;
}
export const StatusBadge = ({ status }) => <Badge tone={statusTone(status)} dot>{statusLabel(status)}</Badge>;

// Progress drawn with the square from the Instech logo, ten blocks to a hundred percent.
export function Blocks({ value = 0, label = 'Progress', className = '' }) {
  const percent = Math.min(Math.max(Number(value) || 0, 0), 100);
  const filled = percent > 0 ? Math.max(Math.round(percent / 10), 1) : 0;
  return (
    <span className={cx('inline-flex items-center gap-x-2', className)} role="img" aria-label={`${label}: ${percent}%`}>
      <span className="flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={cx('h-[11px] w-[7px] rounded-[2.5px] sm:w-[11px] sm:rounded-[3px]', i < filled ? 'bg-dept' : 'bg-[#DFE2E6]')} />
        ))}
      </span>
      <span className="w-10 text-right text-[14px] text-ink-2" aria-hidden="true">{percent}%</span>
    </span>
  );
}

const TINTS = ['#F3D9B1', '#C9DCF5', '#E3D3F2', '#CFE8D8', '#F5CFC7', '#D5E3B8', '#C8E6EA', '#F2D3E3'];
const tintOf = (name) => TINTS[[...String(name || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];

export function Avatar({ name, className = 'h-10 w-10 rounded-lg text-[13px]' }) {
  const picture = usePictures()[name];
  if (picture) return <img src={picture} alt="" className={cx('inline-block shrink-0 object-cover', className)} />; // eslint-disable-line @next/next/no-img-element
  const letters = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return <span aria-hidden="true" style={{ backgroundColor: tintOf(name) }} className={cx('inline-flex shrink-0 items-center justify-center font-semibold text-ink', className)}>{letters}</span>;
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
  <div>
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

// Sections inside a page. `items`: [id, label, count?]. The pages of a department are the tabs in the band.
export function Tabs({ items, value, onChange, label = 'Sections', className = '' }) {
  return (
    <nav aria-label={label} className={cx('-mx-5 overflow-x-auto px-5 [scrollbar-width:none]', className)}>
      <div className="flex min-w-max gap-1.5">
        {items.map(([id, text, count]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={value === id ? 'page' : undefined}
            className={cx('h-11 rounded-lg px-4 font-medium transition-colors', value === id ? 'bg-dept text-white' : 'bg-canvas text-ink hover:bg-[#E6E8EB]')}
          >
            {text}
            {count !== undefined && <span className={cx('ml-1.5', value === id ? 'text-white/80' : 'text-ink-3')}>{count}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function Segmented({ items, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-canvas p-1">
      {items.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cx('h-9 whitespace-nowrap rounded-md px-3 text-[14px] font-medium transition-colors', value === id ? 'bg-surface text-ink shadow-card' : 'text-ink-3 hover:text-ink')}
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
          <div className="mt-1.5 h-2 rounded bg-[#DFE3E8]"><div className="h-full rounded bg-dept" style={{ width: `${Math.max((r.value / max) * 100, 1)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
