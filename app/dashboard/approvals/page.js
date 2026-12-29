'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { approvalsAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { canSeeSalaries } from '../../../lib/roles';
import { useTab } from '../../../hooks/useTab';
import { RequestRow } from '../../../components/approvals';
import ExpenseRequests from '../../../components/ExpenseRequests';
import { shortDate } from '../../../lib/people';
import { Card, Empty, LoadError, Loading, PageHeader, Segmented, Tabs } from '../../../components/ui';

const KINDS = [['', 'All'], ['leave', 'Leave'], ['attendance', 'Attendance'], ['expense', 'Expenses'], ['payroll', 'Salary']];

// Things a department wants a last word on. They are answered on their own page, where the details are.
function DepartmentCard({ title, description, rows = [] }) {
  if (!rows.length) return null;
  return (
    <Card title={title} description={description} flush>
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className="break-words font-medium">{r.title}</p>
              <p className="text-[13px] text-ink-3">{[r.by, shortDate(r.at)].filter(Boolean).join(', ')}</p>
            </div>
            <Link href={r.href} className="btn-secondary btn-sm">Look at it</Link>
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

  const rows = (data?.[tab] || []).filter((r) => !kind || r.kind === kind);
  const kinds = KINDS.filter(([id]) => id !== 'payroll' || canSeeSalaries(user));
  const ask = () => {
    setAsking(true);
    setTab('mine');
  };
  return (
    <>
      <PageHeader title="Approvals" description="Everything that needs an answer, step by step" actions={<button type="button" onClick={ask} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Request an expense</button>} />
      <Tabs className="mb-6" label="Requests" value={tab} onChange={setTab} items={[['waiting', 'Waiting for you', data && data.waiting.length + (data.hr?.length || 0) + (data.accounts?.length || 0) + (data.projects?.length || 0) + (data.development?.length || 0)], ['others', 'Other requests', data?.others.length], ['mine', 'My expense requests']]} />
      {tab === 'mine' ? (
        <ExpenseRequests asking={asking} setAsking={setAsking} />
      ) : failed ? (
        <LoadError what="requests" onRetry={load} />
      ) : (
        <div className="space-y-4">
          {tab === 'waiting' && <DepartmentCard title="HR department" description="New positions, job offers, policies and logins" rows={data?.hr} />}
          {tab === 'waiting' && <DepartmentCard title="Accounts department" description="Bills, advances, final settlements and month-ends" rows={data?.accounts} />}
          {tab === 'waiting' && <DepartmentCard title="Project management" description="Scope changes that need your approval and a price" rows={data?.projects} />}
          {tab === 'waiting' && <DepartmentCard title="Development" description="Releases that are ready to go live" rows={data?.development} />}
          <Segmented label="Kind of request" value={kind} onChange={setKind} items={kinds} />
          <Card flush>
            {!data ? (
              <Loading />
            ) : rows.length ? (
              <ul className="divide-y divide-line">{rows.map((r) => <RequestRow key={r._id} request={r} onChanged={load} />)}</ul>
            ) : (
              <Empty title={tab === 'waiting' ? 'No requests waiting for you' : 'No requests here'}>{tab === 'waiting' ? 'A request shows up here when it reaches your step.' : 'Requests you answered, or that are with someone else, are listed here.'}</Empty>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
