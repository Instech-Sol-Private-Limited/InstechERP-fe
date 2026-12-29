'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../lib/api';
import { errorText } from '../lib/people';
import PasswordInput from './PasswordInput';
import { Field } from './RecordForm';
import { Card } from './ui';

const empty = { currentPassword: '', newPassword: '', repeat: '' };

export default function PasswordForm() {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const differs = !!form.repeat && form.repeat !== form.newPassword;
  const submit = async (e) => {
    e.preventDefault();
    if (differs) return;
    setSaving(true);
    try {
      await authAPI.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success('Password changed');
      setForm(empty);
    } catch (err) {
      toast.error(errorText(err, 'Could not change the password'));
    } finally {
      setSaving(false);
    }
  };
  const input = (name, autoComplete, props) => <PasswordInput required autoComplete={autoComplete} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />;
  return (
    <Card title="Change password">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Current password">{input('currentPassword', 'current-password')}</Field>
        <Field label="New password" hint="At least 6 characters">{input('newPassword', 'new-password', { minLength: 6 })}</Field>
        <Field label="Repeat new password" hint={differs ? <span className="text-bad" role="alert">The new passwords do not match</span> : undefined}>{input('repeat', 'new-password', { 'aria-invalid': differs })}</Field>
        <button disabled={saving || differs} className="btn-primary">{saving ? 'Changing…' : 'Change password'}</button>
      </form>
    </Card>
  );
}
