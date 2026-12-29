'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Archive, ArrowLeft, Download, Forward, MailOpen, Reply, ReplyAll, ShieldAlert, Star, Trash2, Undo2 } from 'lucide-react';
import { mailAPI } from '../../lib/api';
import { MAX_FILES, canReplyAll, fileSize, forward, hasPictures, personName, personText, readFile, replyTo } from '../../lib/mail';
import { errorText, formatMoment } from '../../lib/people';
import { Avatar, IconButton, LoadError, Loading } from '../ui';
import Frame from './Frame';

const LINK = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g;
const Plain = ({ text }) => <div className="whitespace-pre-wrap break-words">{text.split(LINK).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer noopener" className="link">{part}</a> : part))}</div>;

export default function Reader({ box, folder, uid, kinds, onBack, onWrite, onChanged, onGone }) {
  const [mail, setMail] = useState(null);
  const [failed, setFailed] = useState('');
  const [pictures, setPictures] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setMail(null);
    setFailed('');
    setPictures(false);
    mailAPI.message(box._id, uid, folder.path)
      .then((res) => {
        if (!current) return;
        setMail(res.data.data);
        onChanged(uid, { read: true });
      })
      .catch((err) => current && setFailed(errorText(err, 'Could not open this email')));
    return () => { current = false; };
  }, [box._id, folder.path, uid, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (work, fallback) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      toast.error(errorText(err, fallback));
    }
    setBusy(false);
  };
  const mark = (changes) => act(async () => {
    await mailAPI.mark(box._id, uid, folder.path, changes);
    setMail((m) => ({ ...m, ...changes }));
    onChanged(uid, changes);
  }, 'Could not change this email');
  const move = (to, message) => act(async () => {
    await mailAPI.move(box._id, uid, folder.path, to);
    toast.success(message);
    onGone(uid);
  }, 'Could not move this email');
  const getFile = async (f) => (await mailAPI.file(box._id, uid, f.part, folder.path)).data;
  const download = (f) => act(async () => {
    const url = URL.createObjectURL(await getFile(f));
    const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'Could not download the file');
  const passOn = () => act(async () => {
    const fits = mail.attachments.reduce((s, f) => s + f.size, 0) <= MAX_FILES;
    if (!fits) toast('The attachments are too large to forward, so they were left out', { duration: 6000 });
    const files = fits ? await Promise.all(mail.attachments.map(async (f) => readFile(await getFile(f), f.name))) : [];
    onWrite(forward(mail, box, files), 'Forward');
  }, 'Could not get the attachments');

  if (failed) return <div className="p-5"><button type="button" onClick={onBack} className="btn-quiet btn-sm mb-3 lg:hidden"><ArrowLeft size={14} strokeWidth={1.5} /> Back</button><p className="mb-3 text-center text-ink-2">{failed}</p><LoadError what="this email" onRetry={() => setAttempt((n) => n + 1)} /></div>;
  if (!mail) return <Loading rows={6} />;
  const from = mail.from[0];
  const answer = (all) => onWrite(replyTo(mail, box, folder.path, all), 'Reply');
  const away = ['spam', 'trash', 'archive'].includes(folder.kind);
  return (
    <article className="flex min-h-full flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2">
        <button type="button" onClick={onBack} className="btn-quiet btn-sm lg:hidden"><ArrowLeft size={14} strokeWidth={1.5} /> Back</button>
        <button type="button" disabled={busy} onClick={() => answer(false)} className="btn-quiet btn-sm"><Reply size={15} strokeWidth={1.5} /> Reply</button>
        {canReplyAll(mail, box) && <button type="button" disabled={busy} onClick={() => answer(true)} className="btn-quiet btn-sm"><ReplyAll size={15} strokeWidth={1.5} /> Reply all</button>}
        <button type="button" disabled={busy} onClick={passOn} className="btn-quiet btn-sm"><Forward size={15} strokeWidth={1.5} /> Forward</button>
        <span className="ml-auto flex">
          <IconButton icon={Star} label={mail.starred ? 'Remove the star' : 'Star'} aria-pressed={mail.starred} disabled={busy} onClick={() => mark({ starred: !mail.starred })} className={mail.starred ? '[&_svg]:fill-current !text-warn' : ''} />
          <IconButton icon={MailOpen} label="Mark as unread" disabled={busy || !mail.read} onClick={() => mark({ read: false })} />
          {away && kinds.includes('inbox') && <IconButton icon={Undo2} label="Move to the inbox" disabled={busy} onClick={() => move('inbox', 'Moved to the inbox')} />}
          {folder.kind === 'inbox' && kinds.includes('archive') && <IconButton icon={Archive} label="Archive" disabled={busy} onClick={() => move('archive', 'Archived')} />}
          {folder.kind === 'inbox' && kinds.includes('spam') && <IconButton icon={ShieldAlert} label="This is spam" disabled={busy} onClick={() => move('spam', 'Moved to spam')} />}
          {folder.kind !== 'trash' && kinds.includes('trash') && <IconButton icon={Trash2} label="Move to trash" disabled={busy} onClick={() => move('trash', 'Moved to trash')} />}
        </span>
      </div>
      <div className="flex-1 px-5 py-5">
        <h2 className="break-words text-lg leading-7">{mail.subject || 'No subject'}</h2>
        <div className="mt-3 flex items-start gap-3">
          <Avatar name={personName(from)} />
          <div className="min-w-0 flex-1">
            {/* The address is always shown, because anybody can choose any name. */}
            <p className="break-words"><span className="font-medium">{personName(from)}</span>{from?.name && <span className="text-ink-3"> {from.address}</span>}</p>
            <p className="break-words text-[13px] text-ink-3">To {mail.to.map(personText).join(', ') || 'nobody named'}{mail.cc.length > 0 && `, cc ${mail.cc.map(personText).join(', ')}`}</p>
          </div>
          <time className="shrink-0 text-[13px] text-ink-3">{formatMoment(mail.date)}</time>
        </div>
        {mail.html && !pictures && hasPictures(mail.html) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-canvas px-4 py-2.5">
            <p className="text-[13px] text-ink-2">Pictures are hidden, because loading them can tell the sender that you opened this.</p>
            <button type="button" onClick={() => setPictures(true)} className="btn-secondary btn-sm">Show pictures</button>
          </div>
        )}
        <div className="mt-5">{mail.html ? <Frame html={mail.html} pictures={pictures} title="Text of the email" /> : <Plain text={mail.text || 'This email has no text.'} />}</div>
        {mail.cut && <p className="mt-3 text-[13px] text-ink-3">This email is very long. The rest can be read in the webmail.</p>}
        {mail.attachments.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
            {mail.attachments.map((f) => <li key={f.part} className="max-w-full"><button type="button" disabled={busy} onClick={() => download(f)} className="btn-secondary btn-sm max-w-full" title={`Download ${f.name}`}><Download size={14} strokeWidth={1.5} className="shrink-0" /><span className="truncate">{f.name}</span><span className="text-ink-3">{fileSize(f.size)}</span></button></li>)}
          </ul>
        )}
      </div>
    </article>
  );
}
