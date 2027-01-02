'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Plus, Sparkles } from 'lucide-react';
import { tasksAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useAi } from '../../hooks/useAi';
import { useAddParam, useTab } from '../../hooks/useTab';
import { canOpen } from '../../lib/nav';
import { hasFullAccess } from '../../lib/roles';
import { errorText, formatDay, localToday, shortDate, statusLabel } from '../../lib/people';
import TodosFromText from '../../components/ai/TodosFromText';
import { useConfirm } from '../../components/Confirm';
import RecordForm from '../../components/RecordForm';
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
          {(t.automationName || t.from?.name) && `From ${t.automationName || (t.from._id === user._id ? 'you' : t.from.name)}`}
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

function TaskForm({ people, onClose, onSaved }) {
  return (
    <RecordForm
      title="New to-do"
      submitLabel="Add"
      initial={{ title: '', person: people[0]._id, dueDate: '', details: '' }}
      onClose={onClose}
      onSave={async (form) => {
        await tasksAPI.create(form);
        toast.success(form.person === people[0]._id ? 'On your list' : 'Handed over');
        onSaved();
      }}
      sections={[{ fields: [
        { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 200 },
        people.length > 1 && { name: 'person', label: 'Who', options: people.map((p, i) => [p._id, i ? p.name : 'Me']) },
        { name: 'dueDate', label: 'By', type: 'date', optional: true, min: localToday() },
        { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
      ] }]}
    />
  );
}

export default function TasksPage() {
  const { user } = useAuth();
  const [tab, setTab] = useTab(['open', 'closed'], 'open');
  const [view, setView] = useState('mine');
  const [rows, setRows] = useState(null);
  const [people, setPeople] = useState(null); // while a new one is written
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const ai = useAi();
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
  const add = () => tasksAPI.people().then((res) => setPeople(res.data.data)).catch((err) => toast.error(errorText(err, 'Could not open the form')));
  useAddParam(add);
  const added = () => { load(); window.dispatchEvent(new Event('tasks-changed')); };
  return (
    <>
      {people && <TaskForm people={people} onClose={() => setPeople(null)} onSaved={added} />}
      {reading && <TodosFromText why={ai?.why} onDone={added} onClose={() => setReading(false)} />}
      <PageHeader title={view === 'all' ? 'Tasks' : 'My tasks'} description="Things to do, and questions waiting for a yes or no" actions={<>{hasFullAccess(user) && <Segmented label="Whose tasks" value={view} onChange={setView} items={[['mine', 'Mine'], ['all', "Everyone's"]]} />}{ai?.fill && <button type="button" onClick={() => setReading(true)} className="btn-secondary"><Sparkles size={15} strokeWidth={1.75} /> From a text</button>}<button type="button" onClick={add} className="btn-primary"><Plus size={16} strokeWidth={1.75} /> New to-do</button></>} />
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
