'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { companyEmailAPI } from '../../lib/api';
import { runsHr } from '../../lib/roles';
import { shortDate } from '../../lib/people';
import RecordForm, { Field } from '../RecordForm';

// What HR set up for people who join: { domain, companyDomain, slackLink, … }. Empty until it is known, and for everyone else.
export function useCompanyEmail(user) {
  const [setup, setSetup] = useState({});
  const allowed = runsHr(user);
  useEffect(() => {
    if (allowed) companyEmailAPI.get().then((res) => setSetup(res.data.data)).catch(() => {});
  }, [allowed]);
  return setup;
}

// "Noor Haddan" becomes noor.haddan: the first and the last name.
export const suggestAddress = (name) => {
  const words = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z0-9]/g, '')).filter(Boolean);
  return [...new Set([words[0], words.at(-1)])].filter(Boolean).join('.').slice(0, 50);
};

// The form keeps `emailKind` ("new", "existing" or "none") and, once somebody typed one, `localPart`.
// A new mailbox needs Hostinger. Without it, HR can only type an address that exists.
const kindOf = (form, setup) => (!setup.domain && form.emailKind === 'new' ? 'existing' : form.emailKind);
export const partOf = (form, setup, name) => form.localPart ?? (kindOf(form, setup) === 'new' ? suggestAddress(name) : '');
// What the server asks for, or nothing.
export const wantedEmail = (form, setup, name) => (!setup.companyDomain || kindOf(form, setup) === 'none' ? undefined : { kind: kindOf(form, setup), localPart: partOf(form, setup, name) });
export const hasCompanyEmail = (form, setup) => !!setup.companyDomain && kindOf(form, setup) !== 'none';

export function AddressInput({ domain, value, onChange, ...props }) {
  return (
    <span className="flex items-center gap-2">
      <input name="localPart" className="input min-w-0 flex-1" required maxLength={50} autoComplete="off" autoCapitalize="none" spellCheck={false} {...props} value={value} onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} />
      <span className="max-w-[55%] shrink-0 truncate text-ink-2">@{domain}</span>
    </span>
  );
}

export const KINDS = [['new', 'Create a new one'], ['existing', 'Already exists'], ['none', 'Not now']];

// A field for RecordForm. `later` offers to leave it out.
export const companyEmailField = ({ setup, name, later = true }) => setup.companyDomain && {
  name: 'emailKind',
  wide: true,
  render: (form, set) => {
    const kind = kindOf(form, setup);
    const kinds = KINDS.filter(([id]) => (id !== 'new' || setup.domain) && (id !== 'none' || later));
    const hints = {
      new: `Makes the mailbox at Hostinger. They sign in to the ERP with it and read it there${setup.slackLink ? '. The Slack invite is emailed to it' : ''}`,
      existing: 'They sign in to the ERP with it. To read it there, they connect it once under Email with its password',
    };
    return (
      <div role="group" aria-label="Company email" className="space-y-3 rounded-lg border border-line p-4">
        <p className="font-medium">Company email</p>
        {kinds.length > 1 && <div className="flex flex-wrap gap-x-5 gap-y-2.5">
          {kinds.map(([id, label]) => (
            <label key={id} className="flex items-center gap-2"><input type="radio" name="emailKind" checked={kind === id} onChange={() => set({ emailKind: id, localPart: undefined })} /> {label}</label>
          ))}
        </div>}
        {kind !== 'none' && (
          <Field name="localPart" label="Address" hint={hints[kind]}>
            <AddressInput domain={setup.companyDomain} value={partOf(form, setup, name(form))} onChange={(localPart) => set({ localPart })} />
          </Field>
        )}
        {!setup.domain && later && <p className="text-[13px] text-ink-3">To create new ones here, connect Hostinger under Onboarding, Email and Slack.</p>}
      </div>
    );
  },
};

export const slackText = (invite) => (!invite ? '' : { waiting: 'Invite waiting to be sent', sent: `Invite emailed on ${shortDate(invite.at)}`, failed: 'The invite could not be emailed' }[invite.state]);

// For somebody who is on the list already, and to correct an address that was typed.
export function CompanyEmailForm({ employee, setup, onClose, onDone }) {
  const typed = employee.companyEmail;
  // Without the choice to make a new one: they have an address, and a second mailbox would only confuse.
  const offered = typed ? { ...setup, domain: '' } : setup;
  return (
    <RecordForm
      title={`Company email for ${employee.employeeName}`}
      submitLabel="Save"
      initial={{ emailKind: typed ? 'existing' : 'new', localPart: typed ? typed.split('@')[0] : undefined }}
      onClose={onClose}
      onSave={async (form) => {
        const { login, companyEmail } = (await companyEmailAPI.give(employee._id, wantedEmail(form, offered, employee.employeeName))).data.data;
        toast.success('Company email saved');
        onDone(login, companyEmail);
      }}
      sections={[{ fields: [companyEmailField({ setup: offered, name: () => employee.employeeName, later: false })] }]}
    />
  );
}
