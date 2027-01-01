'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { mailAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import PasswordInput from '../PasswordInput';
import RecordForm, { Field } from '../RecordForm';

const provider = (providers) => ({ name: 'provider', label: 'Mail service', wide: true, options: providers.map((p) => [p.key, p.label]), hint: 'In Hostinger, the Emails page says which one you have' });
const signature = { name: 'signature', label: 'Signature', type: 'textarea', wide: true, optional: true, maxLength: 1000, hint: 'Added under new emails' };
const password = (label, hint, required = true) => ({ name: 'password', wide: true, render: (form, set) => <Field label={label} hint={hint} optional={!required}><PasswordInput required={required} maxLength={200} autoComplete="off" value={form.password || ''} onChange={(e) => set({ password: e.target.value })} /></Field> });

function PeopleField({ people, chosen, onChange }) {
  const [query, setQuery] = useState('');
  const shown = people.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div>
      {people.length > 8 && <input type="search" aria-label="Search people" placeholder="Search people" className="input mb-3" value={query} onChange={(e) => setQuery(e.target.value)} />}
      <div className="grid max-h-60 gap-x-4 gap-y-3 overflow-y-auto sm:grid-cols-2">
        {shown.map((p) => <label key={p._id} className="flex min-w-0 items-center gap-2.5"><input type="checkbox" checked={chosen.includes(p._id)} onChange={(e) => onChange(e.target.checked ? [...chosen, p._id] : chosen.filter((x) => x !== p._id))} /><span className="truncate">{p.name}</span></label>)}
      </div>
      <p className="mt-3 text-[13px] text-ink-3">They read and send from this address. Each email in Sent shows who wrote it.</p>
    </div>
  );
}

// `box` is a mailbox to change, or { shared } for a new one.
export function MailboxForm({ box, providers, people, user, onClose, onSaved }) {
  const isNew = !box._id;
  const save = async ({ address, name, provider: service, signature: text, password: secret, people: chosen }) => {
    if (box.shared && !chosen.length) {
      toast.error('Choose at least one person');
      return false;
    }
    const data = { name, signature: text, ...(secret && { password: secret }), ...(box.shared && { people: chosen }) };
    await (isNew ? mailAPI.connect({ ...data, address, provider: service, shared: !!box.shared }) : mailAPI.update(box._id, data));
    toast.success(isNew ? 'Mailbox connected' : 'Saved');
    onSaved();
    return true;
  };
  return (
    <RecordForm
      title={isNew ? (box.shared ? 'Add a shared mailbox' : 'Connect your email') : `Change ${box.address}`}
      description={isNew ? 'The ERP signs in once to check it. The password is stored encrypted' : undefined}
      submitLabel={isNew ? 'Connect' : 'Save changes'}
      initial={{ address: '', name: box.shared ? '' : user?.name || '', provider: 'hostinger', signature: '', password: '', ...box, people: (box.people || []).map((p) => p._id || p) }}
      onClose={onClose}
      onSave={save}
      sections={[
        {
          fields: [
            isNew && { name: 'address', label: 'Email address', type: 'email', required: true, wide: true, maxLength: 120, autoComplete: 'off', placeholder: 'name@yourcompany.com' },
            box.madeHere ? password('Choose a new password', 'For Hostinger webmail or your phone; the ERP does not need it. 8 to 50 characters with a capital, a small letter, a number and a sign', false) : password(isNew ? 'Password of this mailbox' : 'New password', isNew ? 'The one you use in Hostinger webmail, not your ERP password' : 'Only when it was changed in Hostinger', isNew),
            isNew && provider(providers),
            { name: 'name', label: box.shared ? 'Name people see, such as Instech HR' : 'Name people see', required: true, wide: true, maxLength: 80 },
            signature,
          ],
        },
        box.shared && { title: 'Who can open it', fields: [{ name: 'people', wide: true, render: (form, set) => <PeopleField people={people} chosen={form.people} onChange={(chosen) => set({ people: chosen })} /> }] },
      ].filter(Boolean)}
    />
  );
}

// Shown when the mail server no longer accepts the saved password.
export function PasswordAgain({ box, onSaved }) {
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await mailAPI.update(box._id, { password: value });
      toast.success('Connected again');
      onSaved();
    } catch (err) {
      toast.error(err.response?.status === 404 ? 'Only the Operations Manager or the Super Admin can do this for a shared mailbox' : errorText(err, 'Could not connect'));
    }
    setSaving(false);
  };
  return (
    <form onSubmit={save} className="mx-auto max-w-sm space-y-4 px-5 py-10">
      <div><h2 className="text-base">{box.address} needs its password again</h2><p className="mt-1 text-ink-2">The mail server no longer accepts the saved one. It was probably changed in Hostinger.{box.madeHere && ' Choose a new one here.'}{box.shared && ' For a shared mailbox, ask the Operations Manager or the Super Admin.'}</p></div>
      <Field label="Password of this mailbox"><PasswordInput required maxLength={200} autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      <button disabled={saving || !value} className="btn-primary">{saving ? 'Connecting…' : 'Connect again'}</button>
    </form>
  );
}
