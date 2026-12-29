'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { leavesAPI } from '../../lib/api';
import StatusBadge from '../StatusBadge';
import { errorText, formatRange, leaveLabel } from '../../lib/people';

export default function LeavesPanel() {
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState('pending');
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setRows((await leavesAPI.list({ status: status || undefined })).data.data);
    } catch (err) {
      setRows([]);
      toast.error(errorText(err, 'Could not load leave requests'));
    }
  }, [status]);
  useEffect(() => {
    load();
  }, [load]);

  const review = async (leave, next) => {
    let comment = '';
    if (next === 'rejected') {
      comment = prompt('Reason for rejecting (the employee will see this):');
      if (comment === null) return;
    }
    setBusy(leave._id);
    try {
      await leavesAPI.review(leave._id, { status: next, comment });
      toast.success(next === 'approved' ? 'Leave approved' : 'Leave rejected');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not update request'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="bg-erp-panel border border-slate-300 card p-5 md:p-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <h2 className="font-semibold text-slate-950">Leave requests</h2>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="input-base bg-erp-panel border border-slate-300 w-auto">
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="">All</option>
        </select>
      </div>
      {!rows ? (
        <p className="text-sm text-slate-500 py-8 text-center">Loading…</p>
      ) : !rows.length ? (
        <p className="text-sm text-slate-500 py-8 text-center">No {status} leave requests.</p>
      ) : (
        <ul className="divide-y divide-slate-200 mt-3">
          {rows.map((l) => (
            <li key={l._id} className="py-4 flex items-start justify-between gap-4 flex-wrap text-sm">
              <div className="min-w-0">
                <p className="font-semibold text-slate-950">{l.employee?.employeeName || 'Former employee'}</p>
                <p className="text-slate-600">{leaveLabel(l.type)}, {l.days} {l.days === 1 ? 'day' : 'days'}: {formatRange(l.startDate, l.endDate)}</p>
                {l.reason && <p className="text-slate-500 mt-1 break-words">{l.reason}</p>}
                {l.reviewedBy && <p className="text-xs text-slate-500 mt-1">Reviewed by {l.reviewedBy.name}{l.reviewComment ? `: ${l.reviewComment}` : ''}</p>}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={l.status} />
                {['pending', 'rejected'].includes(l.status) && <button disabled={busy === l._id} onClick={() => review(l, 'approved')} className="btn-secondary py-2 text-xs">Approve</button>}
                {['pending', 'approved'].includes(l.status) && <button disabled={busy === l._id} onClick={() => review(l, 'rejected')} className="btn-danger py-2 text-xs">Reject</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
