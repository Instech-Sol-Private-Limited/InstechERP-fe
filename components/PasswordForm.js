'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { errorText } from '../lib/people';
import PasswordInput from './PasswordInput';
import { Field } from './RecordForm';
import { Card } from './ui';

const empty = { currentPassword: '', newPassword: '', repeat: '' };

// `first` is for somebody who signs in with a password they were given.
export default function PasswordForm({ first = false, onDone }) {
  const { renewSession } = useAuth();
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const differs = !!form.repeat && form.repeat !== form.newPassword;
  const submit = async (e) => {
    e.preventDefault();
    if (differs) return;
    setSaving(true);
    try {
      const { data } = await authAPI.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      renewSession(data.token); // every other device is signed out
      toast.success('Password changed');
      setForm(empty);
      onDone?.();
    } catch (err) {
      toast.error(errorText(err, 'Could not change the password'));
    } finally {
      setSaving(false);
    }
  };
  const input = (name, autoComplete, props) => <PasswordInput required autoComplete={autoComplete} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />;
  return (
    <Card title={first ? 'Your password' : 'Change password'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={first ? 'Password you were given' : 'Current password'}>{input('currentPassword', 'current-password')}</Field>
        <Field label="New password" hint="At least 10 characters">{input('newPassword', 'new-password', { minLength: 10 })}</Field>
        <Field label="Repeat new password" hint={differs ? <span className="text-bad" role="alert">The new passwords do not match</span> : undefined}>{input('repeat', 'new-password', { 'aria-invalid': differs })}</Field>
        <button disabled={saving || differs} className="btn-primary">{saving ? 'Saving…' : first ? 'Save and continue' : 'Change password'}</button>
      </form>
    </Card>
  );
}
