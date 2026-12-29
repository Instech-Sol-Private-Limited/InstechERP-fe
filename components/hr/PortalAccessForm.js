'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { employeesAPI } from '../../lib/api';
import { errorText } from '../../lib/people';

const INPUT = 'input-base bg-erp-panel border border-slate-300';

export default function PortalAccessForm({ employee, onClose, onSaved }) {
  const account = employee.portalAccount;
  const [email, setEmail] = useState(account?.email || employee.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (data, message) => {
    setSaving(true);
    try {
      await employeesAPI.portalAccount(employee._id, data);
      toast.success(message);
      onSaved();
    } catch (err) {
      toast.error(errorText(err, 'Could not save portal access'));
      setSaving(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    save({ email, ...(password ? { password } : {}) }, account ? 'Portal access updated' : 'Portal access created');
  };

  return (
    <form onSubmit={submit} className="bg-erp-panel border border-slate-300 card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">Portal access for {employee.employeeName}</h2>
          <p className="text-sm text-slate-500">They sign in with this email and password. Share the password with them yourself; it is not emailed.</p>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="btn-ghost px-3"><X size={14} /></button>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="portal-email">Sign-in email</label>
          <input id="portal-email" type="email" required className={INPUT} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="portal-password">{account ? 'New password (optional)' : 'Temporary password'}</label>
          <input id="portal-password" type="text" autoComplete="off" required={!account} minLength={6} className={INPUT} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={saving} className="btn-primary">{account ? 'Save changes' : 'Create login'}</button>
        {account && (
          <button type="button" disabled={saving} onClick={() => save({ status: account.status === 'active' ? 'disabled' : 'active' }, account.status === 'active' ? 'Portal access turned off' : 'Portal access turned on')} className="btn-ghost">
            {account.status === 'active' ? 'Turn off access' : 'Turn on access'}
          </button>
        )}
      </div>
    </form>
  );
}
