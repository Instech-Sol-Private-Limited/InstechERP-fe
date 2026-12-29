'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FolderOpen, Plus, Search, Users } from 'lucide-react';
import { employeesAPI, projectsAPI } from '../lib/api';
import { canManageProjects } from '../lib/roles';
import { useDialog } from './useDialog';

const OFFICE = ['superadmin', 'operations_manager', 'admin', 'accountant', 'hr'];

export default function CommandSearch({ user, groups, onClose }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState([]);
  const ref = useDialog(onClose);

  useEffect(() => {
    let current = true;
    const none = { data: { data: [] } };
    Promise.all([
      canManageProjects(user) || user.role === 'accountant' ? projectsAPI.list({ limit: 200 }).catch(() => none) : none,
      OFFICE.includes(user.role) ? employeesAPI.list().catch(() => none) : none,
    ]).then(([p, e]) => {
      if (!current) return;
      setRecords([
        ...p.data.data.map((x) => ({ href: `/dashboard/projects/${x._id}`, label: x.name, detail: x.clientName || 'Project', icon: FolderOpen })),
        ...e.data.data.map((x) => ({ href: `/hr?tab=employees&q=${encodeURIComponent(x.employeeName)}`, label: x.employeeName, detail: x.designation || 'Employee', icon: Users })),
      ]);
    });
    return () => {
      current = false;
    };
  }, [user]);

  const pages = useMemo(() => {
    const add = [
      canManageProjects(user) && { href: '/dashboard/projects/new', label: 'New project', detail: 'Add', icon: Plus },
      OFFICE.includes(user.role) && { href: user.role === 'hr' ? '/hr?tab=expenses&add=1' : '/dashboard/expenses?add=1', label: 'Add expense', detail: 'Add', icon: Plus },
      (canManageProjects(user) || user.role === 'hr') && { href: '/hr?tab=employees&add=1', label: 'Add employee', detail: 'Add', icon: Plus },
    ].filter(Boolean);
    return [...groups.flatMap((g) => g.items.map((i) => ({ ...i, detail: g.title || 'Page' }))), ...add];
  }, [groups, user]);

  const words = query.trim().toLowerCase();
  const results = (words ? [...pages, ...records].filter((r) => `${r.label} ${r.detail}`.toLowerCase().includes(words)) : pages).slice(0, 30);
  const open = (item) => {
    onClose();
    router.push(item.href);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      open(results[active]);
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || !results.length) return;
    e.preventDefault();
    const next = (active + step + results.length) % results.length;
    setActive(next);
    document.getElementById(`result-${next}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/40 px-4 pt-[12vh] animate-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} className="w-full max-w-lg overflow-hidden rounded-xl bg-surface shadow-float animate-rise">
        <div className="relative border-b border-line">
          <Search size={18} strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            role="combobox"
            aria-expanded="true"
            aria-controls="results"
            aria-activedescendant={results[active] ? `result-${active}` : undefined}
            aria-label="Search pages, projects and people"
            placeholder="Search pages, projects and people"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-14 w-full bg-transparent pl-12 pr-4 text-base placeholder:text-ink-3 focus:outline-none"
          />
        </div>
        <ul id="results" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((r, i) => (
            <li
              key={r.href + r.label}
              id={`result-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => open(r)}
              className={`flex h-10 cursor-pointer items-center gap-3 rounded-lg px-3 ${i === active ? 'bg-canvas' : ''}`}
            >
              <r.icon size={16} strokeWidth={1.5} className="shrink-0 text-ink-3" />
              <span className="truncate">{r.label}</span>
              <span className="ml-auto shrink-0 text-[13px] text-ink-3">{r.detail}</span>
            </li>
          ))}
          {!results.length && <li className="px-3 py-8 text-center text-ink-3">Nothing matches “{query}”</li>}
        </ul>
      </div>
    </div>
  );
}
