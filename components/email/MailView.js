'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Paperclip, Reply, RotateCw, Star } from 'lucide-react';
import { mailAPI } from '../../lib/api';
import { folderName, mailDate, personName } from '../../lib/mail';
import { errorText } from '../../lib/people';
import { Empty, IconButton, Loading, SearchInput, Tabs } from '../ui';
import { PasswordAgain } from './MailboxForms';
import Reader from './Reader';

const mailChanged = () => window.dispatchEvent(new Event('mail-changed'));

function Row({ mail: m, folder, active, onOpen }) {
  const outgoing = ['sent', 'drafts'].includes(folder.kind);
  const who = (outgoing ? m.to : m.from).map(personName).join(', ') || (outgoing ? 'Nobody yet' : 'Unknown');
  return (
    <li>
      <button type="button" onClick={onOpen} aria-current={active || undefined} className={`block w-full px-4 py-3 text-left transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 ${active ? 'bg-brand-tint' : 'hover:bg-canvas'}`}>
        <span className="flex items-baseline gap-2">
          {!m.read && <span className="h-2 w-2 shrink-0 self-center rounded-[2px] bg-brand-bright"><span className="sr-only">Unread</span></span>}
          <span className={`min-w-0 flex-1 truncate ${m.read ? 'text-ink-2' : 'font-medium text-ink'}`}>{outgoing && 'To '}{who}</span>
          <span className="shrink-0 text-[13px] text-ink-3">{mailDate(m.date)}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate ${m.read ? 'text-ink-3' : 'text-ink'}`}>{m.subject || 'No subject'}</span>
          {m.answered && <Reply size={13} strokeWidth={1.5} className="shrink-0 text-ink-3" aria-label="Answered" />}
          {m.starred && <Star size={13} strokeWidth={1.5} className="shrink-0 fill-current text-warn" aria-label="Starred" />}
          {m.files > 0 && <Paperclip size={13} strokeWidth={1.5} className="shrink-0 text-ink-3" aria-label="Has attachments" />}
        </span>
        {m.sentBy && <span className="mt-0.5 block text-[13px] text-ink-3">Written by {m.sentBy}</span>}
      </button>
    </li>
  );
}

export default function MailView({ boxes, box, onBox, onWrite, onReload, sentCount }) {
  const [folders, setFolders] = useState(null);
  const [folder, setFolder] = useState(null);
  const [page, setPage] = useState(0);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [unread, setUnread] = useState(false);
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(null);
  const [open, setOpen] = useState(null);
  const latest = useRef(0);

  const loadFolders = useCallback(async () => {
    setFailed(null);
    try {
      const found = (await mailAPI.folders(box._id)).data.data;
      setFolders(found);
      setFolder((f) => found.find((x) => x.path === f?.path) || found.find((x) => x.kind === 'inbox') || found[0] || null);
    } catch (err) {
      setFailed(err);
    }
  }, [box._id]);
  useEffect(() => { if (!box.needsPassword) loadFolders(); }, [loadFolders, box.needsPassword]);

  const load = useCallback(async (quiet) => {
    if (!folder) return;
    latest.current += 1;
    const turn = latest.current;
    if (!quiet) setList(null);
    setFailed(null);
    try {
      const { data } = (await mailAPI.messages(box._id, { folder: folder.path, page, search: search || undefined, unread: unread ? 1 : undefined })).data;
      if (turn === latest.current) setList(data);
    } catch (err) {
      if (turn === latest.current && !quiet) setFailed(err);
    }
  }, [box._id, folder, page, search, unread]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (sentCount) load(true); }, [sentCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // New emails show up by themselves while the page is open.
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden && page === 0) load(true); }, 60 * 1000);
    return () => clearInterval(timer);
  }, [load, page]);
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(typed.trim()); setPage(0); }, 400);
    return () => clearTimeout(timer);
  }, [typed]);

  const goTo = (path) => {
    setFolder(folders.find((f) => f.path === path));
    setPage(0);
    setOpen(null);
  };
  if (box.needsPassword || failed?.response?.data?.code === 'MAILBOX_PASSWORD') return <Switch boxes={boxes} box={box} onBox={onBox}><div className="card"><PasswordAgain box={box} onSaved={onReload} /></div></Switch>;

  const change = (uid, changes) => {
    setList((l) => l && { ...l, rows: l.rows.map((r) => (r.uid === uid ? { ...r, ...changes } : r)) });
    mailChanged();
  };
  const last = list ? Math.max(Math.ceil(list.total / list.pageSize) - 1, 0) : 0;
  const main = (folders || []).filter((f) => f.kind);
  const others = (folders || []).filter((f) => !f.kind);
  return (
    <Switch boxes={boxes} box={box} onBox={onBox}>
      {failed ? (
        <div className="card"><Empty title={errorText(failed, 'Could not reach the mail server')} action={<button type="button" onClick={() => (folders ? load() : loadFolders())} className="btn-secondary">Try again</button>} /></div>
      ) : !folders ? (
        <div className="card"><Loading rows={6} /></div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <Tabs label="Folders" value={folder?.path} onChange={goTo} items={main.map((f) => [f.path, folderName(f)])} />
            {others.length > 0 && <select aria-label="Other folders" className="input w-auto" value={others.some((f) => f.path === folder?.path) ? folder.path : ''} onChange={(e) => e.target.value && goTo(e.target.value)}><option value="">Other folders</option>{others.map((f) => <option key={f.path} value={f.path}>{f.name}</option>)}</select>}
          </div>
          <div className="card grid overflow-hidden lg:h-[calc(100vh-280px)] lg:min-h-[480px] lg:grid-cols-[360px_minmax(0,1fr)]">
            <div className={`min-w-0 flex-col lg:flex lg:min-h-0 lg:border-r lg:border-line ${open ? 'hidden' : 'flex'}`}>
              <div className="flex items-center gap-2 border-b border-line p-3">
                <SearchInput value={typed} onChange={setTyped} placeholder="Search this folder" className="sm:!w-full" />
                <button type="button" aria-pressed={unread} onClick={() => { setUnread(!unread); setPage(0); }} className={`btn-sm ${unread ? 'btn-secondary' : 'btn-quiet'}`}>Unread</button>
                <IconButton icon={RotateCw} label="Check for new email" onClick={() => { load(); mailChanged(); }} />
              </div>
              <div className="flex-1 lg:min-h-0 lg:overflow-y-auto">
                {!list ? <Loading rows={6} /> : list.rows.length ? <ul className="divide-y divide-line">{list.rows.map((m) => <Row key={m.uid} mail={m} folder={folder} active={m.uid === open} onOpen={() => setOpen(m.uid)} />)}</ul> : <Empty title={search ? 'No email matches' : unread ? 'Nothing unread' : 'Nothing here'} />}
              </div>
              {list && list.total > list.pageSize && (
                <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[13px] text-ink-3">
                  <span className="pl-1">{page * list.pageSize + 1} to {Math.min((page + 1) * list.pageSize, list.total)} of {list.total}</span>
                  <span className="flex"><IconButton icon={ChevronLeft} label="Newer" disabled={page === 0} onClick={() => setPage(page - 1)} /><IconButton icon={ChevronRight} label="Older" disabled={page >= last} onClick={() => setPage(page + 1)} /></span>
                </div>
              )}
            </div>
            <div className={`min-w-0 lg:block lg:overflow-y-auto ${open ? 'block' : 'hidden'}`}>
              {open ? <Reader key={`${box._id}-${folder.path}-${open}`} box={box} folder={folder} uid={open} kinds={main.map((f) => f.kind)} onBack={() => setOpen(null)} onWrite={onWrite} onChanged={change} onGone={() => { setOpen(null); load(true); mailChanged(); }} /> : <div className="flex h-full items-center justify-center"><Empty title="Choose an email to read" /></div>}
            </div>
          </div>
        </>
      )}
    </Switch>
  );
}

const Switch = ({ boxes, box, onBox, children }) => (
  <>
    {boxes.length > 1 && (
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Mailboxes">
        {boxes.map((b) => (
          <button key={b._id} type="button" aria-pressed={b._id === box._id} onClick={() => onBox(b._id)} className={`rounded-lg border px-3 py-1.5 text-left transition-colors ${b._id === box._id ? 'border-brand bg-brand-tint' : 'border-line bg-surface hover:border-ink-3'}`}>
            <span className="block font-medium">{b.name}</span><span className="block text-[13px] text-ink-3">{b.address}</span>
          </button>
        ))}
      </div>
    )}
    {children}
  </>
);
