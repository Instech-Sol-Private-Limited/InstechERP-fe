'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FolderOpen, ListTodo, Search, Sparkles, Users } from 'lucide-react';
import { useAi } from '../hooks/useAi';
import { actionsFor } from '../lib/actions';
import { openAskAi } from '../lib/ai';
import { employeesAPI, portalAPI, projectsAPI } from '../lib/api';
import { recentPages } from '../lib/recent';
import { canManageProjects, isPortalUser } from '../lib/roles';
import { useDialog } from './useDialog';

const OFFICE = ['superadmin', 'operations_manager', 'admin', 'accountant', 'hr'];

// Other words people use for a page.
const ALSO = {
  '/hr?tab=payroll': 'payroll salary wages pay slip',
  '/hr?tab=requests': 'payroll sheet approve',
  '/hr?tab=leaves': 'holiday vacation absence time off',
  '/portal?tab=leaves': 'holiday vacation absence time off',
  '/hr?tab=shifts': 'working hours holidays eid late overtime absent rules',
  '/hr?tab=attendance': 'timesheet check in hours office location geofence',
  '/portal?tab=attendance': 'attendance hours check in',
  '/hr?tab=devices': 'fingerprint hikvision scanner',
  '/hr?tab=employees': 'staff people team members bank details',
  '/hr?tab=recruitment': 'hiring jobs candidates interviews',
  '/hr?tab=onboarding': 'joining new employee probation assets',
  '/hr?tab=offboarding': 'leaving resignation exit',
  '/portal?tab=payslips': 'salary pay',
  '/accounts?tab=invoices': 'clients billing',
  '/documents': 'letter contract certificate form write word pdf',
  '/documents/templates': 'offer experience letter contract proposal equipment form invoice template word',
  '/documents/letterhead': 'company template logo paper header footer upload word pdf',
  '/accounts?tab=bills': 'suppliers vendors',
  '/accounts?tab=bank': 'cash balance transfer reconcile',
  '/data': 'excel csv download upload backup spreadsheet template',
  '/accounts?tab=close': 'month close',
  '/delivery?tab=projects': 'milestones payments brief launch client updates',
  '/delivery?tab=milestones': 'payments dates late',
  '/bd?tab=handovers': 'won project manager brief',
  '/delivery?tab=changes': 'change request',
  '/dashboard/pm?tab=time': 'hours time logs assignments',
  '/dashboard/superadmin': 'logins passwords roles',
  '/dashboard/designations': 'roles access permissions',
  '/dashboard/settings': 'exchange rate dollar approval steps',
  '/portal?tab=account': 'password picture photo address phone emergency salary designation profile',
  '/dashboard/automations': 'workflow reminders',
  '/dashboard/ai': 'claude artificial intelligence cost price usage limit key',
  '/dashboard/activity': 'audit history deleted records trash recycle bin serilog errors who changed',
};

export default function CommandSearch({ user, groups, onClose }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState([]);
  const ref = useDialog(onClose);
  const ai = useAi();

  useEffect(() => {
    let current = true;
    const none = { data: { data: [] } };
    Promise.all([
      canManageProjects(user) || user.role === 'accountant' ? projectsAPI.list({ limit: 200 }).catch(() => none) : none,
      OFFICE.includes(user.role) ? employeesAPI.list().catch(() => none) : none,
      isPortalUser(user) ? portalAPI.work().then((res) => res.data.data).catch(() => null) : null,
    ]).then(([p, e, mine]) => {
      if (!current) return;
      setRecords([
        ...(mine?.projects || []).map((x) => ({ href: `/portal?tab=work&project=${x._id}`, label: x.name, detail: 'My project', icon: FolderOpen })),
        ...(mine?.tasks || []).filter((t) => t.status !== 'done').map((t) => ({ href: `/portal?tab=work&task=${t._id}`, label: t.title, detail: t.project.name, icon: ListTodo })),
        ...p.data.data.map((x) => ({ href: `/dashboard/projects/${x._id}`, label: x.name, detail: x.clientName || 'Project', icon: FolderOpen })),
        ...e.data.data.map((x) => ({ href: `/hr?tab=employees&q=${encodeURIComponent(x.employeeName)}`, label: x.employeeName, detail: x.designation || 'Employee', icon: Users })),
      ]);
    });
    return () => {
      current = false;
    };
  }, [user]);

  const pages = useMemo(() => groups.flatMap((g) => g.items.map((i) => ({ ...i, detail: g.title || 'Page' }))), [groups]);
  const actions = useMemo(() => actionsFor(user).map((a) => ({ ...a, detail: 'Add' })), [user]);
  const recent = useMemo(() => recentPages(user).slice(1).map((href) => pages.find((p) => p.href === href)).filter(Boolean), [pages, user]);

  // Every word has to match somewhere; a name that starts with what was typed comes first.
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (list) => list
    .filter((r) => words.every((w) => `${r.label} ${r.detail} ${ALSO[r.href] || ''}`.toLowerCase().includes(w)))
    .sort((a, b) => b.label.toLowerCase().startsWith(words[0]) - a.label.toLowerCase().startsWith(words[0]));
  const sections = words.length
    ? [['Pages', match(pages).slice(0, 8)], ['Projects, tasks and people', match(records).slice(0, 12)], ['Add something', match(actions)], ...(ai?.ask ? [['Ask AI', [{ label: query.trim(), detail: 'Page', icon: Sparkles, question: query.trim() }]]] : [])]
    : [['Opened lately', recent], ['Pages', pages], ['Add something', actions]];
  const results = sections.flatMap(([title, list]) => list.map((r, i) => ({ ...r, heading: i ? null : title })));
  const open = (item) => {
    onClose();
    if (item.question) { setTimeout(() => openAskAi({ question: item.question }), 0); return; }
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
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/30 px-4 pt-[12vh] animate-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} className="w-full max-w-lg overflow-hidden rounded-xl bg-surface shadow-float animate-rise">
        <div className="relative border-b border-line">
          <Search size={18} strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            role="combobox"
            aria-expanded="true"
            aria-controls="results"
            aria-activedescendant={results[active] ? `result-${active}` : undefined}
            aria-label="Search pages, projects and people"
            placeholder={ai?.ask ? 'Search, or ask a question' : 'Search pages, projects and people'}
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
            <Fragment key={`${r.heading || ''}${r.href}${r.label}${i}`}>
              {r.heading && <li role="presentation" className={`px-3 pb-1 text-[13px] text-ink-3 ${i ? 'pt-3' : 'pt-1'}`}>{r.heading}</li>}
              <li
                id={`result-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => open(r)}
                className={`flex h-10 cursor-pointer items-center gap-3 rounded-lg px-3 ${i === active ? 'bg-canvas' : ''}`}
              >
                <r.icon size={16} strokeWidth={1.5} className="shrink-0 text-ink-3" />
                <span className="truncate">{r.label}</span>
                {!['Page', 'Add'].includes(r.detail) && <span className="ml-auto shrink-0 text-[13px] text-ink-3">{r.detail}</span>}
              </li>
            </Fragment>
          ))}
          {!results.length && <li className="px-3 py-8 text-center text-ink-3">Nothing matches “{query}”. Try one word, such as leave or invoice</li>}
        </ul>
      </div>
    </div>
  );
}
