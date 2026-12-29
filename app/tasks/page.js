'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { tasksAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useTab } from '../../hooks/useTab';
import { canOpen } from '../../lib/nav';
import { hasFullAccess } from '../../lib/roles';
import { errorText, formatDay, shortDate, statusLabel } from '../../lib/people';
import { useConfirm } from '../../components/Confirm';
import { Badge, Card, Empty, LoadError, Loading, PageHeader, Segmented, Tabs } from '../../components/ui';

const CLOSED = { done: 'good', approved: 'good', rejected: 'bad', cancelled: 'plain' };

function TaskRow({ task: t, showPeople, onChanged }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const answer = async (status) => {
    let comment = '';
    if (status === 'rejected') {
      comment = await confirm({ title: 'Say no to this?', body: t.title, action: 'Reject', input: { label: 'Reason', required: true } });
      if (!comment) return;
    }
    setBusy(true);
    try {
      await tasksAPI.close(t._id, { status, comment });
      toast.success({ done: 'Task done', approved: 'Approved', rejected: 'Rejected' }[status]);
    } catch (err) {
      toast.error(errorText(err, 'Could not save your answer'));
    }
    setBusy(false);
    onChanged();
    window.dispatchEvent(new Event('tasks-changed'));
  };
  const open = t.status === 'open';
  return (
    <li className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
      <div className="min-w-0 max-w-3xl flex-1 basis-64">
        <p className="break-words font-medium">{t.title}</p>
        {t.details && <p className="mt-0.5 whitespace-pre-wrap break-words text-ink-2">{t.details}</p>}
        {t.comment && <p className="mt-1 break-words text-ink-2">Answer: {t.comment}</p>}
        <p className="mt-1.5 text-[13px] text-ink-3">
          {open && t.dueDate && <span className={t.overdue ? 'font-medium text-bad' : ''}>{t.overdue ? 'Was due' : 'Due'} {formatDay(t.dueDate)}. </span>}
          {!open && `${statusLabel(t.status)}${t.closedBy ? ` by ${t.closedBy.name}` : ''}, ${shortDate(t.closedAt)}. `}
          {showPeople && open && `With ${t.assignees.map((a) => a.name).join(', ') || 'nobody'}. `}
          {t.automationName && `From ${t.automationName}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {t.link && canOpen(user, t.link.split('?')[0]) && <Link href={t.link} className="btn-quiet btn-sm">Open page</Link>}
        {!open && <Badge tone={CLOSED[t.status]} dot>{statusLabel(t.status)}</Badge>}
        {t.canClose && t.kind === 'approval' && <button type="button" disabled={busy} onClick={() => answer('rejected')} className="btn-secondary btn-sm">Reject</button>}
        {t.canClose && <button type="button" disabled={busy} onClick={() => answer(t.kind === 'approval' ? 'approved' : 'done')} className="btn-primary btn-sm">{t.kind === 'approval' ? 'Approve' : 'Mark as done'}</button>}
      </div>
    </li>
  );
}

export default function TasksPage() {
  const { user } = useAuth();
  const [tab, setTab] = useTab(['open', 'closed'], 'open');
  const [view, setView] = useState('mine');
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await tasksAPI.list({ status: tab, view })).data.data);
    } catch {
      setFailed(true);
    }
  }, [tab, view]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  return (
    <>
      <PageHeader title={view === 'all' ? 'Tasks' : 'My tasks'} description="Things to do, and questions waiting for a yes or no" actions={hasFullAccess(user) && <Segmented label="Whose tasks" value={view} onChange={setView} items={[['mine', 'Mine'], ['all', "Everyone's"]]} />} />
      <Tabs className="mb-6" label="Tasks" value={tab} onChange={setTab} items={[['open', 'To do'], ['closed', 'Finished']]} />
      {failed ? (
        <LoadError what="tasks" onRetry={load} />
      ) : (
        <Card flush>
          {!rows ? <Loading /> : rows.length ? <ul className="divide-y divide-line">{rows.map((t) => <TaskRow key={t._id} task={t} showPeople={view === 'all'} onChanged={load} />)}</ul> : <Empty title={tab === 'open' ? 'Nothing to do' : 'Nothing finished yet'}>{tab === 'open' ? 'New tasks show up here and behind the bell.' : 'Tasks you finish are kept here.'}</Empty>}
        </Card>
      )}
    </>
  );
}
