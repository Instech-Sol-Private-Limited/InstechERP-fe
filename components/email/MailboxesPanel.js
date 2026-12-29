'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { mailAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../Confirm';
import { Badge, Card, Empty, IconButton, LoadError, Loading } from '../ui';
import { MailboxForm } from './MailboxForms';

export default function MailboxesPanel({ info, onChanged }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const all = useRecords(async () => (info.canManage ? mailAPI.manage() : { data: { data: { boxes: [], people: [] } } }));
  const [editing, setEditing] = useState(null);
  const own = info.boxes.find((b) => !b.shared);
  const saved = () => { all.load(); onChanged(); };
  const disconnect = async (b, mine) => {
    const body = `${mine ? 'You' : b.shared ? 'The people who share it' : `${b.people?.[0]?.name || 'Its owner'}`} can no longer open it in the ERP. The emails stay in Hostinger.`;
    if (await confirm({ title: `Disconnect ${b.address}?`, body, action: 'Disconnect' })) {
      if (await all.run(() => mailAPI.disconnect(b._id), 'Disconnected')) onChanged();
    }
  };
  if (all.failed) return <LoadError what="the mailboxes" onRetry={all.load} />;
  if (!all.data) return <Card flush><Loading /></Card>;
  const { boxes, people } = all.data;
  const given = info.boxes.filter((b) => b.shared);
  const state = (b) => b.needsPassword && <Badge tone="warn" dot>Needs its password</Badge>;
  return (
    <div className="space-y-6">
      {editing && <MailboxForm box={editing} providers={info.providers} people={people} user={user} onClose={() => setEditing(null)} onSaved={saved} />}
      <Card title="Your mailbox" description="Only you can read it in the ERP" flush action={!own && <button type="button" onClick={() => setEditing({})} className="btn-primary btn-sm"><Plus size={14} strokeWidth={1.5} /> Connect your email</button>}>
        {own ? (
          <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-4">
            <div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><span className="break-all font-medium">{own.address}</span>{state(own)}</p><p className="text-[13px] text-ink-3">{own.name}</p></div>
            <div className="flex"><IconButton icon={Pencil} label="Change" onClick={() => setEditing(own)} /><IconButton icon={Trash2} label="Disconnect" onClick={() => disconnect(own, true)} /></div>
          </div>
        ) : <p className="px-5 pb-5 text-ink-3">Not connected yet.</p>}
      </Card>
      {!info.canManage && given.length > 0 && (
        <Card title="Shared with you" flush><ul className="divide-y divide-line border-t border-line">{given.map((b) => <li key={b._id} className="flex flex-wrap items-center gap-2 px-5 py-3"><span className="font-medium">{b.name}</span><span className="text-ink-3">{b.address}</span>{state(b)}</li>)}</ul></Card>
      )}
      {info.canManage && (
        <>
          <Card title="Shared mailboxes" description="Such as hr@ or sales@. You choose who can open each one" flush action={<button type="button" onClick={() => setEditing({ shared: true, people: [] })} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add a shared mailbox</button>}>
            {boxes.some((b) => b.shared) ? (
              <ul className="divide-y divide-line border-t border-line">
                {boxes.filter((b) => b.shared).map((b) => (
                  <li key={b._id} className="flex items-start justify-between gap-4 px-5 py-4">
                    <div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><span className="font-medium">{b.name}</span><span className="break-all text-ink-3">{b.address}</span>{state(b)}</p><p className="mt-0.5 text-[13px] text-ink-3">{b.people.map((p) => p.name).join(', ') || 'Nobody can open it now'}</p></div>
                    <div className="flex shrink-0"><IconButton icon={Pencil} label={`Change ${b.address}`} onClick={() => setEditing(b)} /><IconButton icon={Trash2} label={`Disconnect ${b.address}`} disabled={all.busy} onClick={() => disconnect(b)} /></div>
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 pb-5 text-ink-3">None yet.</p>}
          </Card>
          <Card title="Mailboxes people connected themselves" description="You can disconnect one, but not read it" flush>
            {boxes.some((b) => !b.shared) ? (
              <ul className="divide-y divide-line border-t border-line">
                {boxes.filter((b) => !b.shared).map((b) => <li key={b._id} className="flex items-center justify-between gap-4 px-5 py-3"><div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><span className="font-medium">{b.people[0]?.name}</span><span className="break-all text-ink-3">{b.address}</span>{state(b)}</p></div><IconButton icon={Trash2} label={`Disconnect ${b.address}`} disabled={all.busy} onClick={() => disconnect(b)} /></li>)}
              </ul>
            ) : <Empty title="Nobody yet">Everyone can connect their own under Email.</Empty>}
          </Card>
        </>
      )}
    </div>
  );
}
