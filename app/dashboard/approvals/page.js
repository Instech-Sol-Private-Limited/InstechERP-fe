'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { approvalsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { canSeeSalaries } from '../../../lib/roles';
import { useAddParam, useTab } from '../../../hooks/useTab';
import { RequestRow } from '../../../components/approvals';
import ExpenseRequests from '../../../components/ExpenseRequests';
import { shortDate } from '../../../lib/people';
import { Card, Empty, LoadError, Loading, PageHeader, Segmented, Tabs } from '../../../components/ui';

const KINDS = [['', 'All'], ['leave', 'Leave'], ['attendance', 'Attendance'], ['expense', 'Expenses'], ['payroll', 'Salary']];

const DEPARTMENTS = [
  ['hr', 'People and HR', 'New positions, job offers, policies and logins'],
  ['accounts', 'Accounts', 'Bills, advances, final settlements and month-ends'],
  ['projects', 'Projects', 'Scope changes that need your approval and a price'],
  ['development', 'Development', 'Releases that are ready to go live'],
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
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState('');
  const { user } = useAuth();
  const [asking, setAsking] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData((await approvalsAPI.list()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  useAddParam(() => setAsking(true));

  const all = data?.[tab] || [];
  const shown = all.length ? kind : '';
  const rows = all.filter((r) => !shown || r.kind === shown);
  const kinds = KINDS.filter(([id]) => id !== 'payroll' || canSeeSalaries(user));
  const departments = tab === 'waiting' && !shown ? DEPARTMENTS.filter(([key]) => data?.[key]?.length) : [];
  const ask = () => {
    setAsking(true);
    setTab('mine');
  };
  return (
    <>
      <PageHeader title="Approvals" description="Everything that needs an answer from you" actions={<button type="button" onClick={ask} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Request an expense</button>} />
      <Tabs className="mb-6" label="Requests" value={tab} onChange={setTab} items={[['waiting', 'Waiting for you', data && data.waiting.length + (data.hr?.length || 0) + (data.accounts?.length || 0) + (data.projects?.length || 0) + (data.development?.length || 0)], ['others', 'Other requests', data?.others.length], ['mine', 'My expense requests']]} />
      {tab === 'mine' ? (
        <ExpenseRequests asking={asking} setAsking={setAsking} />
      ) : failed ? (
        <LoadError what="requests" onRetry={load} />
      ) : (
        <div className="space-y-4">
          {all.length > 0 && <Segmented label="Kind of request" value={shown} onChange={setKind} items={kinds} />}
          {departments.map(([key, title, description]) => <DepartmentCard key={key} title={title} description={description} rows={data[key]} />)}
          {/* An empty list says nothing while a department above still waits for an answer. */}
          {(!data || rows.length > 0 || !departments.length) && (
            <Card flush>
              {!data ? (
                <Loading />
              ) : rows.length ? (
                <ul className="divide-y divide-line">{rows.map((r) => <RequestRow key={r._id} request={r} onChanged={load} />)}</ul>
              ) : (
                <Empty title={tab === 'waiting' ? 'Nothing waits for you' : 'No requests here'}>{tab === 'waiting' ? 'A request shows up here when it reaches your step.' : 'Requests you answered, or that are with someone else, are listed here.'}</Empty>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
