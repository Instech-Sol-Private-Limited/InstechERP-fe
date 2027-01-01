'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { companyEmailAPI } from '../../lib/api';
import { runsHr } from '../../lib/roles';
import { shortDate } from '../../lib/people';
import RecordForm, { Field } from '../RecordForm';

// What HR set up for people who join: { domain, slackLink, … }. Empty until it is known, and for everyone else.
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

// The form keeps `makeEmail` and, once somebody typed one, `localPart`.
export const addressIn = (form, name) => (form.makeEmail ? form.localPart ?? suggestAddress(name) : '');

function AddressInput({ domain, value, onChange }) {
  return (
    <span className="flex items-center gap-2">
      <input name="localPart" className="input min-w-0 flex-1" required maxLength={50} autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} />
      <span className="max-w-[55%] shrink-0 truncate text-ink-2">@{domain}</span>
    </span>
  );
}

// A field for RecordForm. `optional` adds the switch.
export const companyEmailField = ({ setup, name, optional = true }) => setup.domain && {
  name: 'makeEmail',
  wide: true,
  render: (form, set) => (
    <div className="space-y-3 rounded-lg border border-line p-4">
      {optional && <label className="flex items-center gap-2.5 font-medium"><input type="checkbox" checked={!!form.makeEmail} onChange={(e) => set({ makeEmail: e.target.checked })} /> Create their company email</label>}
      {form.makeEmail && (
        <Field name="localPart" label="Company email" hint={`They sign in to the ERP with it and read it there${setup.slackLink ? '. The Slack invite is emailed to it' : ''}`}>
          <AddressInput domain={setup.domain} value={addressIn(form, name(form))} onChange={(localPart) => set({ localPart })} />
        </Field>
      )}
    </div>
  ),
};

export const slackText = (invite) => (!invite ? '' : { waiting: 'Invite waiting to be sent', sent: `Invite emailed on ${shortDate(invite.at)}`, failed: 'The invite could not be emailed' }[invite.state]);

// For somebody who is on the list already.
export function CompanyEmailForm({ employee, setup, onClose, onDone }) {
  return (
    <RecordForm
      title={`Company email for ${employee.employeeName}`}
      description="Makes a new mailbox at Hostinger and opens it for them in the ERP"
      submitLabel="Create email"
      initial={{ makeEmail: true }}
      onClose={onClose}
      onSave={async (form) => {
        const { login, companyEmail } = (await companyEmailAPI.create(employee._id, addressIn(form, employee.employeeName))).data.data;
        toast.success('Company email created');
        onDone(login, companyEmail);
      }}
      sections={[{ fields: [companyEmailField({ setup, name: () => employee.employeeName, optional: false })] }]}
    />
  );
}
