'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { approvalsAPI } from '../lib/api';
import { stageLabel } from '../lib/approvals';
import { formatMoney } from '../lib/currency';
import { errorText, formatDay, formatMonth, formatRange, leaveLabel, plural, sentence, shortDate } from '../lib/people';
import { correctionReason, payTopic } from '../lib/requests';
import PolicyCheck from './ai/PolicyCheck';
import { useConfirm } from './Confirm';
import RecordForm from './RecordForm';
import Change from './requests/Change';
import { Badge, Person, StatusBadge } from './ui';

export const RequestStatus = ({ request }) =>
  request.status === 'pending' ? <Badge tone="warn" dot>{request.forYou ? 'Waiting for you' : request.stage === 'manager' ? 'With the manager' : request.stage ? `With ${stageLabel(request.stage)}` : 'Waiting'}</Badge> : <StatusBadge status={request.status} />;

// Who answered, and who is still to come.
export function Steps({ request }) {
  const steps = request.steps || [];
  if (!steps.length) return null;
  const comments = steps.filter((s) => s.comment);
  return (
    <div className="mt-3">
      <ol aria-label="Approval steps" className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {steps.map((s) => {
          const current = request.status === 'pending' && s.stage === request.stage;
          return (
            <li key={s.stage} className={`flex items-start gap-1.5 ${s.status === 'pending' && !current ? 'text-ink-3' : 'text-ink-2'}`}>
              <span aria-hidden="true" className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] ${s.status === 'approved' ? 'bg-brand text-white' : s.status === 'rejected' ? 'bg-bad text-white' : current ? 'border-2 border-warn' : 'border border-line-2'}`}>
                {s.status === 'approved' && <Check size={12} strokeWidth={2.5} />}
                {s.status === 'rejected' && <X size={12} strokeWidth={2.5} />}
              </span>
              {stageLabel(s.stage)}
              <span className="min-w-0 text-ink-3">{s.status !== 'pending' ? `${s.status} by ${s.by?.name || 'a former user'}, ${shortDate(s.at)}` : current ? 'waiting' : request.status === 'pending' ? 'next' : 'not asked'}</span>
            </li>
          );
        })}
      </ol>
      {comments.map((s) => <p key={s.stage} className="mt-1.5 break-words text-ink-2">{s.by?.name || stageLabel(s.stage)}: {s.comment}</p>)}
    </div>
  );
}

const nameOf = (r) => r.employee?.employeeName || r.requestedBy?.name || r.requesterName || 'Former employee';

const ABOUT = {
  leave: (r) => [`${leaveLabel(r.type)} leave, ${plural(r.days, 'day')}`, formatRange(r.startDate, r.endDate)],
  expense: (r) => [`${r.title}, ${formatMoney(r.amount, r.currency)}`, `${sentence(r.category)}, ${formatDay(r.date)}${r.vendor ? `, ${r.vendor}` : ''}`],
  attendance: (r) => [`Attendance on ${formatDay(r.date)}`, correctionReason(r.reason)],
  payroll: (r) => [`Salary of ${formatMonth(r.month)}`, payTopic(r.topic)],
};
const OUTCOME = { add: (o) => `Add ${formatMoney(o.amount, o.currency)} to the next salary`, take: (o) => `Take back ${formatMoney(o.amount, o.currency)} from the next salary`, none: () => 'The salary was right, nothing changes' };

// What Accounts found out about a salary question. The next step approves this answer.
function SalaryAnswer({ request: r, onClose, onSave }) {
  return (
    <RecordForm
      title={`Answer ${nameOf(r)}`}
      description={`${ABOUT.payroll(r).join(', ')}. Approved salaries stay as they are; the difference goes on the next one`}
      submitLabel="Send answer"
      initial={{ side: 'add', amount: '', comment: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'side', label: 'What did you find', wide: true, options: [['add', 'We paid too little'], ['take', 'We paid too much'], ['none', 'The salary was right']] },
        form.side !== 'none' && { name: 'amount', label: `Difference (${r.outcome?.currency || 'PKR'})`, type: 'number', required: true, wide: true },
        { name: 'comment', label: 'Explanation (they see this)', type: 'textarea', required: true, wide: true, maxLength: 500 },
      ] }]}
    />
  );
}

// What they have left of this kind of leave this year, for whoever answers.
function Balance({ request: r }) {
  const b = r.balance;
  if (!b) return null;
  const over = r.days - b.left;
  return <p className={`mt-1 ${over > 0 ? 'font-medium text-warn' : 'text-ink-2'}`}>{b.left > 0 ? `${b.left} of ${plural(b.allowed, 'day')} left this year` : `Nothing left of ${plural(b.allowed, 'day')} this year`}{over > 0 && b.left > 0 && `, ${plural(over, 'day')} too few`}</p>;
}

// One request with the buttons that answer it. `kind` is leave, expense, attendance or payroll.
export function RequestRow({ request: r, onChanged }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [title, detail] = ABOUT[r.kind](r);
  const text = r.reason && r.kind === 'leave' ? r.reason : r.kind === 'payroll' ? r.details : r.note;

  const send = async (decision, comment, found) => {
    const { data } = await approvalsAPI.decide(r.kind, r._id, { decision, comment, answer: found });
    const next = data.data;
    toast.success(decision === 'rejected' ? (r.status === 'approved' ? 'Taken back' : 'Request rejected') : next.status === 'approved' ? 'Request approved' : `Approved. Now with ${stageLabel(next.stage)}`);
  };
  const refresh = async () => {
    window.dispatchEvent(new Event('approvals-changed'));
    await onChanged();
  };
  const answer = async (decision) => {
    if (decision === 'approved' && r.kind === 'payroll' && !r.outcome?.side) return setAnswering(true);
    let comment = '';
    if (decision === 'rejected') {
      comment = await confirm({
        title: r.status === 'approved' ? `Take back ${nameOf(r)}'s ${r.kind === 'attendance' ? 'correction' : 'leave'}?` : `Reject ${nameOf(r)}'s request?`,
        body: r.kind === 'leave' ? detail : title,
        action: r.status === 'approved' ? 'Take back' : 'Reject',
        input: { label: 'Reason (they see this)', required: true },
      });
      if (!comment) return undefined;
    }
    setBusy(true);
    // An answered request leaves the list at once, and comes back when the answer could not be saved.
    setGone(r.status === 'pending');
    try {
      await Promise.all([send(decision, comment), new Promise((done) => setTimeout(done, 220))]);
      await refresh();
    } catch (err) {
      toast.error(errorText(err, 'Could not answer the request'));
      setGone(false);
      await refresh();
    }
    setGone(false);
    setBusy(false);
    return undefined;
  };

  return (
    <li inert={gone ? '' : undefined} className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${gone ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]'}`}>
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
          {answering && <SalaryAnswer request={r} onClose={() => setAnswering(false)} onSave={async ({ comment, side, amount }) => { await send('approved', comment, { side, amount }); refresh(); }} />}
          <div className="min-w-0 max-w-3xl">
            <Person name={nameOf(r)} detail={[r.employee?.designation, r.employee?.manager?.name && `${r.employee.manager.name}'s team`].filter(Boolean).join(', ') || undefined} />
            <p className="mt-2 font-medium">{title}</p>
            <p className="text-ink-2">{detail}</p>
            {text && <p className="mt-1 whitespace-pre-wrap break-words text-ink-2">{text}</p>}
            <Balance request={r} />
            {r.kind === 'attendance' && <Change request={r} />}
            {r.outcome?.side && <p className="mt-1 font-medium">{OUTCOME[r.outcome.side](r.outcome)}</p>}
            {r.link && <a href={r.link} target="_blank" rel="noreferrer" className="link">Open proof</a>}
            {r.receiptLink && <a href={r.receiptLink} target="_blank" rel="noreferrer" className="link">Open receipt</a>}
            <Steps request={r} />
            {r.canDecide && ['leave', 'expense'].includes(r.kind) && <PolicyCheck kind={r.kind} id={r._id} />}
            {!r.steps?.length && r.reviewedBy && <p className="mt-1 text-[13px] text-ink-3">Answered by {r.reviewedBy.name}{r.reviewComment ? `: ${r.reviewComment}` : ''}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RequestStatus request={r} />
            {(r.canDecide || r.canWithdraw) && <button type="button" disabled={busy} onClick={() => answer('rejected')} className="btn-secondary btn-sm">{r.canWithdraw ? 'Take back' : 'Reject'}</button>}
            {r.canDecide && <button type="button" disabled={busy} onClick={() => answer('approved')} className="btn-primary btn-sm">{r.kind === 'payroll' && !r.outcome?.side ? 'Answer' : 'Approve'}</button>}
          </div>
        </div>
      </div>
    </li>
  );
}
