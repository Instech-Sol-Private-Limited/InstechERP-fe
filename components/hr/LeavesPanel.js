'use client';

import { useCallback, useEffect, useState } from 'react';
import { leavesAPI } from '../../lib/api';
import { RequestRow } from '../approvals';
import { Card, Empty, LoadError, Loading, PageHeader, Tabs } from '../ui';

const FILTERS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled'], ['', 'All']];

export default function LeavesPanel() {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState('pending');
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await leavesAPI.list()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const count = (s) => rows?.filter((l) => !s || l.status === s).length;
  const shown = (rows || []).filter((l) => !status || l.status === status);

  return (
    <>
      <PageHeader title="Leave" description="Everyone's leave, and where each request is" />
      <Tabs className="mb-6" label="Leave status" value={status} onChange={setStatus} items={FILTERS.map(([id, label]) => [id, label, count(id)])} />
      {failed ? (
        <LoadError what="leave requests" onRetry={load} />
      ) : (
        <Card flush>
          {!rows ? (
            <Loading />
          ) : shown.length ? (
            <ul className="divide-y divide-line">{shown.map((l) => <RequestRow key={l._id} request={{ ...l, kind: 'leave' }} onChanged={load} />)}</ul>
          ) : (
            <Empty title={status === 'pending' ? 'No requests waiting' : 'Nothing here'}>{status === 'pending' ? 'New requests from employees show up here.' : null}</Empty>
          )}
        </Card>
      )}
    </>
  );
}
