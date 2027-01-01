'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { approvalsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { canSeeSalaries } from '../../../lib/roles';
import { useAddParam, useTab } from '../../../hooks/useTab';
import { useRecords } from '../../../hooks/useRecords';
import { RequestRow } from '../../../components/approvals';
import ExpenseRequests from '../../../components/ExpenseRequests';
import { shortDate } from '../../../lib/people';
import { Card, Empty, LoadError, Loading, PageHeader, Segmented, Tabs } from '../../../components/ui';

const KINDS = [['', 'All'], ['leave', 'Leave'], ['attendance', 'Attendance'], ['expense', 'Expenses'], ['payroll', 'Salary']];

const DEPARTMENTS = [
  ['hr', 'People and HR', 'New positions, job offers, policies and logins'],
  ['accounts', 'Accounts', 'Bills, loans, final settlements and month-ends'],
  ['projects', 'Projects', 'Scope changes that need your approval and a price'],
  ['development', 'Development', 'Releases that are ready to go live'],
  ['data', 'Import and export', 'Lists that somebody wants to take out of the ERP or bring in'],
];

// Things a department wants a last word on. They are answered on their own page, where the details are.
function DepartmentCard({ title, description, rows }) {
  return (
    <Card title={title} description={description} flush>
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <li key={r._id} className="relative flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-canvas">
            <div className="min-w-0">
              <Link href={r.href} className="stretch break-words font-medium">{r.title}</Link>
              <p className="text-[13px] text-ink-3">{[r.by, shortDate(r.at)].filter(Boolean).join(', ')}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand" aria-hidden="true">Open <ArrowRight size={14} strokeWidth={1.5} /></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function ApprovalsPage() {
  const [tab, setTab] = useTab(['waiting', 'others', 'mine'], 'waiting');
  const { data, failed, load } = useRecords(approvalsAPI.list);
  const [kind, setKind] = useState('');
  const { user } = useAuth();
  const [asking, setAsking] = useState(false);
  useAddParam(() => setAsking(true));

  // Whoever has full access can answer a request that is with somebody else too.
  const more = (data?.others || []).filter((r) => r.canDecide);
  const rest = (data?.others || []).filter((r) => !r.canDecide);
  const all = tab === 'waiting' ? [...(data?.waiting || []), ...more] : rest;
  const shown = all.length ? kind : '';
  const ofKind = (list) => list.filter((r) => !shown || r.kind === shown);
  const rows = ofKind(tab === 'waiting' ? data?.waiting || [] : rest);
  const also = tab === 'waiting' ? ofKind(more) : [];
  const kinds = KINDS.filter(([id]) => id !== 'payroll' || canSeeSalaries(user));
  const departments = tab === 'waiting' && !shown ? DEPARTMENTS.filter(([key]) => data?.[key]?.length) : [];
  return (
    <>
      <PageHeader title="Approvals" description="Everything that needs an answer from you" actions={<Link href="/dashboard/approvals?tab=mine&add=1" className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Request an expense</Link>} />
      <Tabs className="mb-6" label="Requests" value={tab} onChange={setTab} items={[['waiting', 'To answer', data && data.waiting.length + (data.hr?.length || 0) + (data.accounts?.length || 0) + (data.projects?.length || 0) + (data.development?.length || 0)], ['others', 'Everything else', data && rest.length], ['mine', 'My expense requests']]} />
      {tab === 'mine' ? (
        <ExpenseRequests asking={asking} setAsking={setAsking} />
      ) : failed ? (
        <LoadError what="requests" onRetry={load} />
      ) : (
        <div className="space-y-4">
          {all.length > 0 && <Segmented label="Kind of request" value={shown} onChange={setKind} items={kinds} />}
          {departments.map(([key, title, description]) => <DepartmentCard key={key} title={title} description={description} rows={data[key]} />)}
          {/* An empty list says nothing while something else still waits for an answer. */}
          {(!data || rows.length > 0 || (!departments.length && !also.length)) && (
            <Card title={also.length ? 'Waiting for you' : undefined} flush>
              {!data ? (
                <Loading />
              ) : rows.length ? (
                <ul className="divide-y divide-line">{rows.map((r) => <RequestRow key={r._id} request={r} onChanged={load} />)}</ul>
              ) : (
                <Empty title={tab === 'waiting' ? 'Nothing to answer' : 'No requests here'}>{tab === 'waiting' ? 'A request shows up here when it reaches your step.' : 'Requests you answered, or that are with someone else, are listed here.'}</Empty>
              )}
            </Card>
          )}
          {also.length > 0 && (
            <Card title="You can also answer these" description="They are with somebody else right now, but you may answer for them" flush>
              <ul className="divide-y divide-line">{also.map((r) => <RequestRow key={r._id} request={r} onChanged={load} />)}</ul>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
