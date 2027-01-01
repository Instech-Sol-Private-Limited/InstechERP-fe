'use client';

import Link from 'next/link';
import toast from 'react-hot-toast';
import { Copy } from 'lucide-react';
import { EMPLOYMENT_TYPES, nameIn } from '../../lib/hr';
import { ROLE_LABELS } from '../../lib/nav';
import { formatDay, shortDate } from '../../lib/people';
import { slackText } from './CompanyEmail';
import SendAccess from './SendAccess';
import RecordDocuments from '../documents/RecordDocuments';
import SidePanel from '../SidePanel';
import { Avatar, IconButton, StatusBadge } from '../ui';

// Lines without a value stay away, and so does a section without lines unless it says why with `empty`.
function Section({ title, lines, empty }) {
  const filled = lines.filter(([, value]) => value);
  if (!filled.length && !empty) return null;
  return (
    <section>
      <h3 className="font-semibold">{title}</h3>
      {filled.length ? (
        <dl className="mt-2 divide-y divide-line">
          {filled.map(([label, value]) => (
            <div key={label} className="flex gap-4 py-2.5">
              <dt className="w-32 shrink-0 text-ink-3">{label}</dt>
              <dd className="min-w-0 flex-1 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-2 text-ink-3">{empty}</p>
      )}
    </section>
  );
}

const signInText = (account) => {
  if (!account) return 'No login yet';
  if (account.waiting) return `Waiting for approval as ${ROLE_LABELS[account.waiting]}`;
  if (account.status !== 'active') return 'Turned off';
  if (account.isStaff) return 'Signs in with a staff account';
  return account.mustChangePassword ? 'Has a login, not signed in yet' : 'Can sign in';
};

const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Account number copied');
  } catch {
    toast.error('Could not copy. Select the number instead');
  }
};

// Everything on record about one person. `salary` is only given to people who may see it.
export default function EmployeeProfile({ employee: e, salary, paid, canManage, givesAccess, sendsAccess, onSent, seesDocuments, welcome, onEmail, onInvite, onEdit, onAccess, onDelete, onClose }) {
  const account = e.portalAccount;
  const active = e.status === 'active';
  return (
    <SidePanel
      label={e.employeeName}
      title={(
        <div className="flex items-center gap-4">
          <Avatar name={e.employeeName} className="h-14 w-14 rounded-xl text-[18px]" />
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold leading-7">{e.employeeName}</h2>
            <p className="text-ink-3">{e.designation || 'No designation'}</p>
          </div>
        </div>
      )}
      onClose={onClose}
      footer={canManage && (
        <>
          <button type="button" onClick={onDelete} className="btn-quiet -ml-3 mr-auto px-3 text-bad hover:text-bad">Delete</button>
          {e.email && <Link href={`/email?about=employee&record=${e._id}`} className="btn-secondary">Email</Link>}
          {givesAccess && !account?.isStaff && !account?.waiting && <button type="button" onClick={onAccess} className="btn-secondary">Sign-in access</button>}
          <button type="button" data-autofocus onClick={onEdit} className="btn-primary">Edit</button>
        </>
      )}
    >
      <div className="space-y-7">
        <Section
          title="Job"
          lines={[
            ['Status', e.status !== 'active' && <StatusBadge status={e.status} />],
            ['Department', e.department],
            ['Manager', e.manager?.name || e.supervisor],
            ['Joined', e.dateOfJoining && shortDate(e.dateOfJoining)],
            ['Type', nameIn(EMPLOYMENT_TYPES, e.employmentType)],
            ['Work location', [e.workLocation, e.worksRemotely && 'Works remotely'].filter(Boolean).join(', ')],
            ['Device ID', e.deviceUserId],
            ['Last day', e.lastWorkingDay && shortDate(e.lastWorkingDay)],
          ]}
        />
        {seesDocuments && <section><h3 className="mb-2 font-semibold">Documents</h3><RecordDocuments about="employee" record={e._id} name={e.employeeName} write /></section>}
        <Section
          title="Contact"
          empty="No phone or email yet."
          lines={[
            ['Phone', e.contactNumber && <a href={`tel:${e.contactNumber}`} className="link">{e.contactNumber}</a>],
            ['Email', e.email && <a href={`mailto:${e.email}`} className="link">{e.email}</a>],
            ['CNIC', e.cnic],
            ['Birthday', e.birthday && formatDay(e.birthday).replace(/^\w+, /, '')],
            ['Home address', e.address],
            ['Emergency', (e.emergencyName || e.emergencyPhone) && <>{e.emergencyName}{e.emergencyPhone && <a href={`tel:${e.emergencyPhone}`} className="link block">{e.emergencyPhone}</a>}</>],
          ]}
        />
        {salary && <Section title="Salary" lines={[['Each month', <span key="salary" className="font-semibold">{salary}</span>]]} />}
        {(e.companyEmail || (welcome?.companyDomain && active)) && (
          <section>
            <Section
              title="Company email"
              empty="Not added yet."
              lines={[
                ['Address', e.companyEmail && <a href={`mailto:${e.companyEmail}`} className="link">{e.companyEmail}</a>],
                ['Slack', slackText(e.slackInvite)],
              ]}
            />
            {welcome?.companyDomain && active && (!e.companyEmail || e.companyEmailTyped) && <button type="button" onClick={onEmail} className="btn-secondary btn-sm mr-2 mt-2">{e.companyEmail ? 'Correct the address' : 'Add company email'}</button>}
            {e.companyEmail && active && welcome?.slackLink && e.slackInvite?.state !== 'waiting' && <button type="button" onClick={onInvite} className="btn-secondary btn-sm mt-2">{e.slackInvite ? 'Send the Slack invite again' : 'Send the Slack invite'}</button>}
          </section>
        )}
        {paid && <Section
          title="Bank"
          empty="No bank details yet."
          lines={[
            ['Bank', e.bankName],
            ['Account title', e.bankAccountTitle],
            ['Account number', e.bankAccountNumber && <span className="flex items-center gap-1"><span className="min-w-0 break-all">{e.bankAccountNumber}</span><IconButton icon={Copy} label="Copy account number" onClick={() => copy(e.bankAccountNumber)} className="-my-2" /></span>],
          ]}
        />}
        {canManage && <Section title="Sign-in" lines={[['State', signInText(account)], ['Role', account && !account.waiting && ROLE_LABELS[account.role]], ['Email', account?.email], ['Details sent', account?.mustChangePassword && e.accessSent && `${shortDate(e.accessSent.at)}, to ${e.accessSent.to}`]]} />}
        {sendsAccess && active && account?.status === 'active' && account.mustChangePassword && !account.waiting && <SendAccess key={e._id} employee={e._id} name={e.employeeName} onSent={onSent} />}
        {e.notes && <section><h3 className="font-semibold">Notes</h3><p className="mt-2 whitespace-pre-line break-words text-ink-2">{e.notes}</p></section>}
      </div>
    </SidePanel>
  );
}
