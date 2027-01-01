'use client';

import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy } from 'lucide-react';
import { ROLE_LABELS } from '../../lib/nav';
import { shortDate } from '../../lib/people';
import { runsHr } from '../../lib/roles';
import { useAuth } from '../../contexts/AuthContext';
import { useDialog } from '../useDialog';
import SendAccess from './SendAccess';

const TEXT = {
  waiting: (l) => ['Waiting for approval', `The ${ROLE_LABELS[l.role]} role can see more than an employee, so the Operations Manager or the Super Admin has to approve it. They get the one-time password and hand it over.`],
  no_email: () => ['No login yet', 'There is no email on the record. Open their profile under Employees and choose Sign-in access to add one. The login is made then.'],
  bad_email: (l) => ['No login yet', `${l.email} is not a complete email address. Open their profile under Employees and choose Sign-in access to correct it.`],
  not_company: (l) => ['No login yet', `People sign in with their company email, and ${l.email} is a private one. Open their profile under Employees and add their company email. The login is made then.`],
  email_taken: (l) => ['No login yet', `${l.email} already belongs to another account. Open their profile under Employees, choose Sign-in access and use another email.`],
  failed: () => ['No login yet', 'The login could not be made. Open their profile under Employees and choose Sign-in access to try again.'],
};

const SLACK = { no_sender: ' The Slack invite was not sent, because the ERP has no mailbox to send it from. Add a shared one, such as hr@, under Email, Mailboxes.', sending: ' The Slack invite is on its way to it.', old_link: ' The Slack invite waits, because the invite link has run out. Add a new one under Onboarding, Email and Slack.' };
const READING = { created: 'is ready. They read it in the ERP under Email.', existing: 'is saved. To read it in the ERP, they connect it once under Email with its password.' };
const emailText = (e) => (READING[e.state] ? `Company email ${e.address} ${READING[e.state]}${SLACK[e.slack] || ''}` : `The company email was not added. ${e.reason} Open their profile under Employees to try again. Their login is made then.`);

// What to copy for somebody whose login is ready.
export const signInText = (l) => `Your Instech ERP login\nAddress: ${window.location.origin}/login\nEmail: ${l.email}\nOne-time password: ${l.password}\nIt works until ${shortDate(l.expiresAt)}. You choose your own password when you sign in.`;
// Why there is no login, in a sentence. Nothing when there is one.
export const noLoginText = (login, email) => (email && !READING[email.state] ? emailText(email) : TEXT[login?.state]?.(login)[1]);

// `email` is what happened with their company email, when one was asked for.
function Dialog({ name, login: l, email, onSent, onClose }) {
  const ref = useDialog(onClose);
  const { user } = useAuth();
  const ready = l?.state === 'ready';
  const emails = ready && l.employee && runsHr(user);
  const [title, body] = ready ? [`Sign-in details for ${name}`, `${emails ? 'Email these to them, or copy them.' : 'Give these to them yourself.'} The password is only shown now, and they choose their own when they sign in.`] : TEXT[l?.state]?.(l) || [READING[email.state] ? 'Company email saved' : 'No company email yet', ''];
  const address = `${window.location.origin}/login`;
  const rows = ready && [['Address', address], ['Email', l.email], ['One-time password', l.password], ['Works until', shortDate(l.expiresAt)], ['Role', ROLE_LABELS[l.role]]];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(signInText(l));
      toast.success('Copied');
    } catch {
      toast.error('Could not copy. Select the text instead');
    }
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-4 animate-fade sm:items-center">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-surface p-5 shadow-float animate-rise focus:outline-none">
        <h2 className="text-base">{title}</h2>
        {body && <p className="mt-1 text-ink-2">{!ready && <>{name}: </>}{body}</p>}
        {email && <p className={`mt-3 break-words rounded-lg px-3 py-2.5 ${READING[email.state] ? 'bg-canvas' : 'bg-warn-tint text-warn'}`}>{emailText(email)}</p>}
        {rows && (
          <dl className="mt-4 divide-y divide-line rounded-lg border border-line">
            {rows.map(([label, value]) => <div key={label} className="flex gap-3 px-4 py-2"><dt className="w-36 shrink-0 text-ink-3">{label}</dt><dd className={`min-w-0 flex-1 break-all ${label === 'One-time password' ? 'font-mono font-medium' : 'font-medium'}`}>{value}</dd></div>)}
          </dl>
        )}
        {emails && <div className="mt-4"><SendAccess employee={l.employee} name={name} password={l.password} onSent={onSent} /></div>}
        <div className="mt-5 flex justify-end gap-2">
          {ready && <button type="button" onClick={copy} className="btn-secondary"><Copy size={16} strokeWidth={1.5} /> Copy</button>}
          <button type="button" data-autofocus onClick={onClose} className="btn-primary">Done</button>
        </div>
      </div>
    </div>
  );
}

// const [signInDetails, showLogin] = useSignInDetails(onSent); `onSent` runs when the details were emailed.
// showLogin(name, login, then, email) takes the `login` and `companyEmail` parts of an answer from the server. `then` runs once it is closed.
export function useSignInDetails(onSent) {
  const [shown, setShown] = useState(null);
  const show = useCallback((name, login, then, email) => {
    if (login?.state === 'changed' && login.role) toast.success(`${name} now signs in as ${ROLE_LABELS[login.role]}`);
    // Opens after the form it follows has closed, so the page gets its focus and scrolling back.
    if (login?.state === 'ready' || TEXT[login?.state] || email) setTimeout(() => setShown({ name, login, then, email }));
    else then?.();
  }, []);
  const close = () => {
    setShown(null);
    shown.then?.();
  };
  return [shown && <Dialog name={shown.name} login={shown.login} email={shown.email} onSent={onSent} onClose={close} />, show];
}
