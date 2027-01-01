'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { payrollRunsAPI } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { hasFullAccess } from '../lib/roles';
import { errorText, formatMonth, plural, shortDate } from '../lib/people';
import { accountFields, useAccounts } from './accounts/money';
import { useConfirm } from './Confirm';
import RecordForm from './RecordForm';
import { Empty, StatusBadge } from './ui';

// Salary sheets sent for approval. Only the Super Admin and the Operations Manager get the buttons that decide.
export default function SalarySheets({ runs, money, onChanged }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const canReview = hasFullAccess(user);
  const [paying, setPaying] = useState(null);
  const accounts = useAccounts(canReview);

  const run = async (call, message) => {
    try {
      await call();
      toast.success(message);
      onChanged();
    } catch (err) {
      toast.error(errorText(err, 'Could not update the salary sheet'));
    }
  };
  const review = (r, status, message, comment = '') => run(() => payrollRunsAPI.review(r._id, { status, comment }), message);
  const askChanges = async (r) => {
    const comment = await confirm({ title: 'Ask for changes?', body: `Whoever prepared the ${formatMonth(r.month)} sheet gets it back with your note.`, action: 'Send back', danger: false, input: { label: 'What should change', required: true } });
    if (comment) review(r, 'amendment_requested', 'Sent back', comment);
  };
  const approve = async (r) => {
    if (await confirm({ title: `Approve ${formatMonth(r.month)}?`, body: `${plural(r.employeeCount, 'person', 'people')}, ${money.text(r.netTotal)} in total.`, action: 'Approve', danger: false })) review(r, 'approved', 'Salary sheet approved');
  };

  if (!runs.length) return <Empty title="No salary sheets sent yet">Accounts or HR prepares the month under Salaries, then sends it here for approval.</Empty>;
  return (
    <>
      {paying && (
        <RecordForm
          title={`Mark ${formatMonth(paying.month)} as paid`}
          description={`${plural(paying.employeeCount, 'salary', 'salaries')} worth ${money.text(paying.netTotal)}. This cannot be undone`}
          submitLabel="Mark as paid"
          initial={{ account: '' }}
          onClose={() => setPaying(null)}
          onSave={async ({ account }) => {
            await payrollRunsAPI.review(paying._id, { status: 'paid', comment: '', account });
            toast.success('Marked as paid');
            onChanged();
          }}
          sections={(form) => [{ fields: accountFields(accounts.filter((a) => a.currency === 'PKR'), form, 'PKR') }]}
        />
      )}
      <ul className="divide-y divide-line border-t border-line">
        {runs.map((r) => (
          <li key={r._id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-3"><p className="font-medium">{formatMonth(r.month)}</p><StatusBadge status={r.status} /></div>
              <p className="mt-1 text-ink-2">{plural(r.employeeCount, 'person', 'people')}, {money.text(r.netTotal)}</p>
              <p className="text-[13px] text-ink-3">Sent by {r.createdBy?.name || 'HR'} on {shortDate(r.submittedAt || r.createdAt)}</p>
              {r.notes && <p className="mt-1 text-ink-2">Note: {r.notes}</p>}
              {r.status === 'amendment_requested' && r.amendmentReason && <p className="mt-2 rounded-lg bg-bad-tint px-3 py-2 text-bad">To change: {r.amendmentReason}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {canReview && ['submitted', 'under_review'].includes(r.status) && (
                <>
                  {r.status === 'submitted' && <button type="button" onClick={() => review(r, 'under_review', 'Marked as under review')} className="btn-quiet btn-sm">Mark as reviewing</button>}
                  <button type="button" onClick={() => askChanges(r)} className="btn-secondary btn-sm">Ask for changes</button>
                  <button type="button" onClick={() => approve(r)} className="btn-primary btn-sm">Approve</button>
                </>
              )}
              {canReview && r.status === 'approved' && (
                <>
                  <button type="button" onClick={() => askChanges(r)} className="btn-secondary btn-sm">Ask for changes</button>
                  <button type="button" onClick={() => setPaying(r)} className="btn-primary btn-sm">Mark as paid</button>
                </>
              )}
              {r.status === 'amendment_requested' && <button type="button" onClick={() => run(() => payrollRunsAPI.recalculate(r._id, { resubmit: true, note: 'Updated and resubmitted' }), 'Sent for approval again')} className="btn-primary btn-sm">Update totals and send again</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
