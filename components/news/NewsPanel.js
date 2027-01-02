'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pin, Plus } from 'lucide-react';
import { newsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import { localToday, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import DepartmentsField from '../DepartmentsField';
import PolicyText from '../hr/PolicyText';
import RecordForm from '../RecordForm';
import SidePanel from '../SidePanel';
import { Badge, Card, DataTable, Empty, LoadError, Loading, PageHeader, PageLoading, Person } from '../ui';

const blank = { title: '', body: '', departments: [], endsOn: '', pinned: false, mustConfirm: false };
const tick = (name, label) => ({ name, wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={!!form[name]} onChange={(e) => set({ [name]: e.target.checked })} /> {label}</label> });

function NewsForm({ news, departments, onClose, onSave }) {
  const old = !!news._id;
  return (
    <RecordForm
      title={old ? 'Edit news' : 'Write news'}
      description={old ? undefined : 'Everybody it is for gets a notification and sees it on their home page'}
      submitLabel={old ? 'Save changes' : 'Publish'}
      initial={{ ...Object.fromEntries(Object.keys(blank).map((k) => [k, news[k] ?? blank[k]])), again: false }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'title', label: 'Title', required: true, wide: true, maxLength: 120, placeholder: 'The office is closed on Friday' },
        { name: 'body', label: 'News', type: 'textarea', rows: 8, required: true, wide: true, maxLength: 5000, hint: 'Start a line with - for a list' },
        { name: 'departments', wide: true, render: (form, set) => <DepartmentsField departments={departments} chosen={form.departments} onChange={(d) => set({ departments: d })} /> },
        { name: 'endsOn', label: 'Show until', type: 'date', min: localToday(), optional: true, wide: true, hint: 'After this day it leaves the home pages. It stays in the list of news' },
        tick('pinned', 'Keep it above other news'),
        tick('mustConfirm', 'Everybody has to confirm that they read it'),
        old && tick('again', 'Send it again, so that everybody reads the new text'),
      ] }]}
    />
  );
}

function Readers({ news }) {
  const { data, failed, load } = useRecords(() => newsAPI.readers(news._id));
  if (failed) return <LoadError what="the readers" onRetry={load} />;
  if (!data) return <Loading />;
  const rows = [...data].sort((a, b) => !!a.readAt - !!b.readAt);
  return (
    <Card title={news.mustConfirm ? 'Who has confirmed it' : 'Who has read it'} description={`${data.filter((r) => r.readAt).length} of ${data.length}`} className="mt-8" flush>
      {rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <li key={r._id} className="flex items-center justify-between gap-4 px-5 py-2.5"><Person name={r.name} detail={r.department} />{r.readAt ? <Badge tone="good" dot>{shortDate(r.readAt)}</Badge> : <Badge>Not yet</Badge>}</li>)}</ul> : <Empty title="Nobody to read it">Nobody with a login is in the departments you chose.</Empty>}
    </Card>
  );
}

function NewsView({ news: n, writes, busy, run, onEdit, onClose }) {
  const confirm = useConfirm();
  // Opening it is reading it. Confirming takes a click.
  const silent = n.waits && !n.mustConfirm;
  useEffect(() => {
    if (silent) newsAPI.read(n._id, false).catch(() => {});
  }, [silent, n._id]);
  const remove = async () => {
    if (await confirm({ title: `Delete ${n.title}?`, body: 'Nobody sees it any more.' }) && await run(() => newsAPI.delete(n._id), 'News deleted')) onClose();
  };
  const sure = n.waits && n.mustConfirm;
  return (
    <SidePanel
      title={n.title}
      onClose={onClose}
      footer={(writes || sure) && (
        <>
          {writes && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}
          {writes && <button type="button" disabled={busy} onClick={onEdit} className="btn-secondary">Edit</button>}
          {sure && <button type="button" disabled={busy} onClick={() => run(() => newsAPI.read(n._id, true), 'Thank you, confirmed')} className="btn-primary">I have read this</button>}
        </>
      )}
    >
      <p className="mb-4 text-[13px] text-ink-3">{[n.by?.name || 'The company', shortDate(n.publishedAt), `for ${n.departments.join(', ') || 'everyone'}`, n.endsOn && `on the home pages until ${shortDate(n.endsOn)}`].filter(Boolean).join(', ')}</p>
      <PolicyText text={n.body} />
      {writes && <Readers key={n.updatedAt} news={n} />}
    </SidePanel>
  );
}

export default function NewsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const open = useSearchParams().get('open');
  const { data, failed, busy, load, run } = useRecords(newsAPI.list);
  const [editing, setEditing] = useState(null);
  useAddParam(() => setEditing({}), !!data?.writes);
  if (failed) return <LoadError what="the news" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { news, writes, departments } = data;
  const viewing = !editing && open && news.find((n) => n._id === open);
  const close = () => { router.replace(pathname, { scroll: false }); load(); };
  const save = async (form) => {
    await (editing._id ? newsAPI.update(editing._id, form) : newsAPI.create(form));
    toast.success(editing._id && !form.again ? 'News updated' : 'News published');
    load();
  };
  const state = (n) => (n.over ? <Badge>Over</Badge> : n.waits ? <Badge tone="warn" dot>{n.mustConfirm ? 'Please confirm' : 'New'}</Badge> : writes ? <Badge tone="good" dot>On home pages</Badge> : <Badge tone="good" dot>Read</Badge>);
  return (
    <>
      {editing && <NewsForm news={editing} departments={departments} onClose={() => setEditing(null)} onSave={save} />}
      {viewing && <NewsView news={viewing} writes={writes} busy={busy} run={run} onEdit={() => setEditing(viewing)} onClose={close} />}
      <PageHeader title="Company news" description={writes ? 'Messages for everybody or for some departments. Rules that people have to follow belong under Policies' : undefined} actions={writes && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Write news</button>} />
      <Card flush>
        <DataTable
          label="Company news"
          rows={news}
          sortable={false}
          onOpen={(n) => router.replace(`${pathname}?open=${n._id}`, { scroll: false })}
          columns={[
            { label: 'News', cell: (n) => <span className="block min-w-0 max-w-xl"><span className="flex items-center gap-1.5 font-medium">{n.pinned && <Pin size={14} strokeWidth={1.75} className="shrink-0 text-brand" aria-label="Pinned" />}<span className="break-words">{n.title}</span></span><span className="line-clamp-1 text-[13px] text-ink-3">{n.body}</span></span> },
            { label: 'From', wide: true, cell: (n) => n.by?.name || 'The company' },
            { label: 'Date', cell: (n) => <span className="whitespace-nowrap">{shortDate(n.publishedAt)}</span> },
            ...(writes ? [{ label: 'For', cell: (n) => n.departments.join(', ') || 'Everyone' }, { label: 'Read by', cell: (n) => <span className="whitespace-nowrap">{n.read} of {n.audience}</span> }] : []),
            { label: 'Status', cell: state },
          ]}
          empty={<Empty title="No news yet">{writes ? 'Tell everybody about holidays, new people or changes in the office. It shows on their home page until they have read it.' : 'What the company wants you to know shows up here.'}</Empty>}
        />
      </Card>
    </>
  );
}
