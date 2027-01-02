'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PenLine } from 'lucide-react';
import { mailAPI } from '../../lib/api';
import { takeHandOver, textToHtml } from '../../lib/ai';
import { blankMail, signatureHtml } from '../../lib/mail';
import { useAuth } from '../../contexts/AuthContext';
import { useAddParam, useTab } from '../../hooks/useTab';
import Compose from '../../components/email/Compose';
import MailView from '../../components/email/MailView';
import { MailboxForm } from '../../components/email/MailboxForms';
import MailboxesPanel from '../../components/email/MailboxesPanel';
import TemplatesPanel from '../../components/email/TemplatesPanel';
import { Card, Empty, LoadError, PageHeader, PageLoading, Tabs } from '../../components/ui';

function NotSecure({ canManage }) {
  return (
    <Card>
      <Empty title="Email opens once the ERP has a secure address">
        Without https, mailbox passwords and emails could be read on the way.
        {canManage ? ' Give the ERP a web address and run scripts/setup-https.sh on the server, then open the ERP on its https address.' : ' If the ERP already has an https address, open it there. Otherwise ask the Super Admin.'}
      </Empty>
    </Card>
  );
}

export default function EmailPage() {
  const { user } = useAuth();
  const [tab, setTab] = useTab(['mail', 'templates', 'mailboxes'], 'mail');
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const [boxId, setBoxId] = useState(null);
  const [writing, setWriting] = useState(null); // { draft, title, about, record }
  const [connecting, setConnecting] = useState(false);
  const [sent, setSent] = useState(0);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setInfo((await mailAPI.get()).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const usable = info?.boxes.filter((b) => !b.needsPassword) || [];
  const box = info?.boxes.find((b) => b._id === boxId) || info?.boxes[0];
  const from = usable.find((b) => b._id === box?._id) || usable[0];
  const write = (draft, title, extra) => setWriting({ draft: { ...draft, box: (draft.uid || draft.box ? box : from)._id }, title, ...extra });

  // An email that Ask AI wrote: "To:", "Subject:", and the text below them.
  const fresh = () => {
    const blank = blankMail(from);
    const text = takeHandOver();
    if (!text) return blank;
    const [, to = ''] = text.match(/^To:[ \t]*(.*)$/mi) || [];
    const [, subject = ''] = text.match(/^Subject:[ \t]*(.*)$/mi) || [];
    const body = text.replace(/^(To|Subject):.*\n?/gmi, '').trim();
    return { ...blank, to: (to.match(/[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}/gi) || []).map((address) => ({ name: '', address })), subject: subject.trim().slice(0, 300), html: `${textToHtml(body)}${signatureHtml(from)}` };
  };
  useAddParam(() => write(fresh(), 'New email'), !!from);

  // A record elsewhere in the ERP opens this page with ?about=candidate&record=…
  const about = params.get('about');
  const record = params.get('record');
  useEffect(() => {
    if (!about || !record || !from) return;
    write(blankMail(from), 'New email', { about, record });
    router.replace(pathname, { scroll: false });
  }, [about, record, from]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <LoadError what="your email" onRetry={load} />;
  if (!info) return <PageLoading />;
  return (
    <>
      {writing && <Compose key={writing.draft.box + writing.title} {...writing} boxes={usable} onClose={() => setWriting(null)} onSent={() => setSent((n) => n + 1)} />}
      {connecting && <MailboxForm box={{}} providers={info.providers} user={user} onClose={() => setConnecting(false)} onSaved={load} />}
      <PageHeader title="Email" actions={from && <button type="button" onClick={() => write(blankMail(from), 'New email')} className="btn-primary"><PenLine size={16} strokeWidth={1.5} /> New email</button>} />
      <Tabs className="mb-6" label="Email" value={tab} onChange={setTab} items={[['mail', 'Mail'], ['templates', 'Templates'], ['mailboxes', 'Mailboxes']]} />
      {tab === 'templates' ? (
        <TemplatesPanel canWrite={!!from} onUse={(t) => write(blankMail(from), 'New email', { template: t._id })} />
      ) : !info.secure ? (
        <NotSecure canManage={info.canManage} />
      ) : tab === 'mailboxes' ? (
        <MailboxesPanel info={info} onChanged={load} />
      ) : box ? (
        <MailView key={box._id} boxes={info.boxes} box={box} onBox={setBoxId} onWrite={(draft, title) => write(draft, title)} onReload={load} sentCount={sent} />
      ) : (
        <Card>
          <Empty title="Read and send your company email here" action={<button type="button" onClick={() => setConnecting(true)} className="btn-primary">Connect your email</button>}>
            You need the address and password you use in Hostinger webmail. Nobody else in the ERP can read your mailbox.{info.canManage && ' Add shared ones, such as hr@, under Mailboxes.'}
          </Empty>
        </Card>
      )}
    </>
  );
}
