'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { leavesAPI } from '../../lib/api';
import { errorText, formatRange, leaveLabel, plural } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { Card, Empty, LoadError, Loading, PageHeader, Person, StatusBadge, Tabs } from '../ui';

const FILTERS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled'], ['', 'All']];

export default function LeavesPanel() {
  const confirm = useConfirm();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState('pending');
  const [busy, setBusy] = useState(null);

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

  const review = async (leave, next) => {
    let comment = '';
    if (next === 'rejected') {
      comment = await confirm({ title: `Reject ${leave.employee?.employeeName || 'this'}'s leave?`, body: formatRange(leave.startDate, leave.endDate), action: 'Reject', input: { label: 'Reason (the employee sees this)' } });
      if (comment === null) return;
    }
    setBusy(leave._id);
    try {
      await leavesAPI.review(leave._id, { status: next, comment });
      toast.success(next === 'approved' ? 'Leave approved' : 'Leave rejected');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not update the request'));
    } finally {
      setBusy(null);
    }
  };
  const count = (s) => rows?.filter((l) => !s || l.status === s).length;
  const shown = (rows || []).filter((l) => !status || l.status === status);

  return (
    <>
      <PageHeader title="Leave" description="Answer requests from the employee portal" />
      <Tabs className="mb-6" label="Leave status" value={status} onChange={setStatus} items={FILTERS.map(([id, label]) => [id, label, count(id)])} />
      {failed ? (
        <LoadError what="leave requests" onRetry={load} />
      ) : (
        <Card flush>
          {!rows ? (
            <Loading />
          ) : !shown.length ? (
            <Empty title={status === 'pending' ? 'No requests waiting' : 'Nothing here'}>{status === 'pending' ? 'New requests from employees show up here.' : null}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {shown.map((l) => (
                <li key={l._id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 max-w-2xl">
                    <Person name={l.employee?.employeeName || 'Former employee'} detail={`${leaveLabel(l.type)}, ${plural(l.days, 'day')}`} />
                    <p className="mt-2">{formatRange(l.startDate, l.endDate)}</p>
                    {l.reason && <p className="mt-1 break-words text-ink-2">{l.reason}</p>}
                    {l.reviewedBy && <p className="mt-1 text-[13px] text-ink-3">Answered by {l.reviewedBy.name}{l.reviewComment ? `: ${l.reviewComment}` : ''}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {l.status !== 'pending' && <StatusBadge status={l.status} />}
                    {['pending', 'approved'].includes(l.status) && <button type="button" disabled={busy === l._id} onClick={() => review(l, 'rejected')} className="btn-secondary btn-sm">Reject</button>}
                    {['pending', 'rejected'].includes(l.status) && <button type="button" disabled={busy === l._id} onClick={() => review(l, 'approved')} className="btn-primary btn-sm">Approve</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
