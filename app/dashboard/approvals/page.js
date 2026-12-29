'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { approvalsAPI } from '../../../lib/api';
import { useTab } from '../../../hooks/useTab';
import { RequestRow } from '../../../components/approvals';
import ExpenseRequests from '../../../components/ExpenseRequests';
import { Card, Empty, LoadError, Loading, PageHeader, Segmented, Tabs } from '../../../components/ui';

const KINDS = [['', 'All'], ['leave', 'Leave'], ['expense', 'Expenses']];

export default function ApprovalsPage() {
  const [tab, setTab] = useTab(['waiting', 'others', 'mine'], 'waiting');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState('');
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
  const ask = () => {
    setAsking(true);
    setTab('mine');
  };
  return (
    <>
      <PageHeader title="Approvals" description="Leave and expense requests, step by step" actions={<button type="button" onClick={ask} className="btn-secondary"><Plus size={16} strokeWidth={1.5} /> Request an expense</button>} />
      <Tabs className="mb-6" label="Requests" value={tab} onChange={setTab} items={[['waiting', 'Waiting for you', data?.waiting.length], ['others', 'Other requests', data?.others.length], ['mine', 'My expense requests']]} />
      {tab === 'mine' ? (
        <ExpenseRequests asking={asking} setAsking={setAsking} />
      ) : failed ? (
        <LoadError what="requests" onRetry={load} />
      ) : (
        <div className="space-y-4">
          <Segmented label="Kind of request" value={kind} onChange={setKind} items={KINDS} />
          <Card flush>
            {!data ? (
              <Loading />
            ) : rows.length ? (
              <ul className="divide-y divide-line">{rows.map((r) => <RequestRow key={r._id} request={r} onChanged={load} />)}</ul>
            ) : (
              <Empty title={tab === 'waiting' ? 'Nothing waiting for you' : 'No requests here'}>{tab === 'waiting' ? 'A request shows up here when it reaches your step.' : 'Requests you answered, or that are with someone else, are listed here.'}</Empty>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
