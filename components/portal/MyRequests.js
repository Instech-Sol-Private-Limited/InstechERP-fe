'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { portalAPI } from '../../lib/api';
import { formatMoney } from '../../lib/currency';
import { formatDay, formatMonth, formatRange, leaveLabel, plural, shortDate } from '../../lib/people';
import { DESK_NAMES, correctionReason, payTopic } from '../../lib/requests';
import { useRecords } from '../../hooks/useRecords';
import { RequestStatus, Steps } from '../approvals';
import { useConfirm } from '../Confirm';
import Change from '../requests/Change';
import ReplyForm from '../requests/ReplyForm';
import Thread from '../requests/Thread';
import { Badge, Card, Empty, LoadError, Loading, Segmented } from '../ui';
import { AskForm, CorrectionForm, SalaryQuestionForm } from './RequestForms';

const today = () => new Date().toLocaleDateString('en-CA');
const isOpen = (r) => ['pending', 'with_employee', 'with_staff'].includes(r.status);

function DeskStatus({ request: r }) {
  if (r.status === 'done') return <Badge tone="good" dot>Finished</Badge>;
  if (r.status === 'cancelled') return <Badge>Closed</Badge>;
  return r.status === 'with_employee' ? <Badge tone={r.dueDate && r.dueDate < today() ? 'bad' : 'warn'} dot>Waiting for you</Badge> : <Badge tone="info" dot>With {DESK_NAMES[r.desk]}</Badge>;
}

const RESULT = { add: (o) => `${formatMoney(o.amount, o.currency)} is added to your salary`, take: (o) => `${formatMoney(o.amount, o.currency)} is taken back from your salary`, none: () => 'Nothing changes on your next salary' };

const ABOUT = {
  leave: (r) => [`${leaveLabel(r.type)} leave, ${plural(r.days, 'day')}`, formatRange(r.startDate, r.endDate)],
  expense: (r) => [`${r.title}, ${formatMoney(r.amount, r.currency)}`, `Expense, ${formatDay(r.date)}`],
  attendance: (r) => [`Attendance on ${formatDay(r.date)}`, correctionReason(r.reason)],
  payroll: (r) => [`Salary of ${formatMonth(r.month)}`, payTopic(r.topic)],
  desk: (r) => [r.title, r.askedBy === 'staff' ? `${DESK_NAMES[r.desk]} asked you${r.dueDate ? `, needed by ${formatDay(r.dueDate)}` : ''}` : `You asked ${DESK_NAMES[r.desk]}`],
};

function Row({ request: r, onReply, onCancel }) {
  const [title, detail] = ABOUT[r.kind](r);
  const text = r.kind === 'payroll' ? r.details : r.kind === 'attendance' || r.kind === 'expense' ? r.note : r.reason;
  const canCancel = (['attendance', 'payroll'].includes(r.kind) && r.status === 'pending') || (r.kind === 'desk' && r.askedBy === 'employee' && isOpen(r));
  return (
    <li className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="break-words font-medium">{title}</p>
        <p className="text-ink-2">{detail}</p>
        {text && <p className="mt-1 whitespace-pre-wrap break-words text-ink-3">{text}</p>}
        {r.kind === 'attendance' && <Change request={r} />}
        {r.kind !== 'desk' && r.link && <a href={r.link} target="_blank" rel="noreferrer" className="link">Open proof</a>}
        {r.kind === 'desk' ? <Thread request={r} /> : <Steps request={r} />}
        {r.status === 'rejected' && r.reviewComment && !r.steps?.some((s) => s.status === 'rejected') && <p className="mt-1.5 break-words text-ink-2">{r.steps?.length ? 'Taken back: ' : ''}{r.reviewComment}</p>}
        {r.outcome?.side && <p className="mt-2 font-medium">{RESULT[r.outcome.side](r.outcome)}{r.outcome.side !== 'none' && (r.paidIn ? `, on your ${formatMonth(r.paidIn)} payslip` : '. You see it on your next payslip')}.</p>}
        <p className="mt-1.5 text-[13px] text-ink-3">Sent on {shortDate(r.createdAt)}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {r.kind === 'desk' ? <DeskStatus request={r} /> : <RequestStatus request={r} />}
        {canCancel && <button type="button" onClick={() => onCancel(r, title)} className="btn-quiet btn-sm">Cancel</button>}
        {r.kind === 'desk' && isOpen(r) && <button type="button" onClick={() => onReply(r)} className={`${r.status === 'with_employee' ? 'btn-primary' : 'btn-secondary'} btn-sm`}>{r.status === 'with_employee' ? 'Answer' : 'Add something'}</button>}
      </div>
    </li>
  );
}

// Everything the person asked for or was asked for. `asking` is which form is open.
export default function MyRequests({ asking, setAsking }) {
  const confirm = useConfirm();
  const { data, failed, load, run } = useRecords(portalAPI.requests);
  const [view, setView] = useState('open');
  const [replying, setReplying] = useState(null);
  const done = () => {
    load();
    window.dispatchEvent(new Event('requests-changed'));
  };
  const cancel = async (r, title) => {
    if (await confirm({ title: 'Cancel this request?', body: title, action: 'Cancel request' })) await run(() => portalAPI.cancelRequest(r.kind, r._id), 'Request cancelled');
  };
  const form = { onClose: () => setAsking(null), onDone: done };
  if (failed) return <LoadError what="your requests" onRetry={load} />;
  const items = data?.items || [];
  const mine = items.filter((r) => r.status === 'with_employee');
  const rest = items.filter((r) => r.status !== 'with_employee' && isOpen(r) === (view === 'open'));
  const list = (rows) => <ul className="divide-y divide-line">{rows.map((r) => <Row key={r._id} request={r} onReply={setReplying} onCancel={cancel} />)}</ul>;
  return (
    <div className="space-y-4">
      {asking === 'day' && <CorrectionForm rules={data?.rules} {...form} />}
      {asking === 'salary' && <SalaryQuestionForm {...form} />}
      {asking === 'desk' && <AskForm {...form} />}
      {replying && (
        <ReplyForm
          title={replying.title}
          description={`Your answer goes to ${DESK_NAMES[replying.desk]}`}
          uploads={replying}
          about={replying}
          onClose={() => setReplying(null)}
          onSave={async (f) => {
            await portalAPI.reply(replying._id, f);
            toast.success('Sent');
            done();
          }}
        />
      )}
      {!!mine.length && <Card title="Waiting for you" flush><div className="border-t border-line">{list(mine)}</div></Card>}
      <Segmented label="Which requests" value={view} onChange={setView} items={[['open', 'Open'], ['closed', 'Finished']]} />
      <Card flush>
        {!data ? <Loading /> : rest.length ? list(rest) : <Empty title={view === 'open' ? 'Nothing open' : 'Nothing finished yet'}>{view === 'open' ? 'Leave, expenses, corrections and questions you send are listed here with who has them now.' : 'Requests move here once they have an answer.'}</Empty>}
      </Card>
    </div>
  );
}
