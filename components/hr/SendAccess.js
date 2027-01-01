'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';
import { companyEmailAPI } from '../../lib/api';
import { errorText } from '../../lib/people';

// Emails somebody how to sign in, at their personal address. `password` is the one-time password on the screen.
// Without it the server makes a new one. `short` is for a table.
export default function SendAccess({ employee, name, password, short, onSent }) {
  const [info, setInfo] = useState(null);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  useEffect(() => {
    companyEmailAPI.access(employee).then((res) => {
      setInfo(res.data.data);
      setTo((typed) => typed || res.data.data.to);
    }).catch(() => setInfo({}));
  }, [employee]);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const sent = (await companyEmailAPI.sendAccess(employee, { to: to.trim(), password })).data.data;
      setSentTo(sent.to);
      toast.success(`Sent to ${sent.to}`);
      onSent?.(sent);
    } catch (err) {
      toast.error(errorText(err, 'Could not send the email'));
    } finally {
      setBusy(false);
    }
  };

  const what = info?.mailbox ? `Sends the ERP login and the password of ${info.mailbox}.` : 'Sends the ERP login.';
  return (
    <form onSubmit={send}>
      {!short && <label htmlFor={`access-${employee}`} className="mb-1.5 block text-[13px] text-ink-2">Personal email</label>}
      <div className="flex flex-wrap gap-2">
        <input id={`access-${employee}`} type="email" required maxLength={254} autoComplete="off" className="input min-w-[11rem] flex-1" aria-label={short ? `Personal email of ${name}` : undefined} placeholder={short ? 'Personal email' : undefined} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
        <button type="submit" disabled={busy || !info} className="btn-secondary"><Send size={16} strokeWidth={1.5} /> {busy ? 'Sending…' : sentTo ? 'Send again' : short ? 'Send' : 'Email login details'}</button>
      </div>
      <p className="mt-1.5 break-words text-[13px] text-ink-3" role="status">{sentTo ? `Sent to ${sentTo}.` : !short && `${what}${password ? '' : ' It has a new temporary password, and an earlier one stops working.'}`}</p>
    </form>
  );
}
