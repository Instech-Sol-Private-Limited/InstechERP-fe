'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthScreen from '../../components/AuthScreen';
import PasswordInput from '../../components/PasswordInput';
import { Field } from '../../components/RecordForm';
import { useAuth } from '../../contexts/AuthContext';
import { homeFor } from '../../lib/nav';
import { isPortalUser } from '../../lib/roles';
import { errorText } from '../../lib/people';

const safeRedirect = (path) => {
  if (!path) return null;
  try {
    const url = new URL(path, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : null;
  } catch {
    return null;
  }
};

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await login(form.email, form.password);
      const home = homeFor(user);
      router.push(isPortalUser(user) ? home : safeRedirect(params.get('redirect')) || home);
    } catch (err) {
      setError(errorText(err, err.response ? 'Could not sign in. Check your email and password.' : 'Could not reach the server. Try again in a moment.'));
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      title="Sign in"
      description="Use the email and password you were given"
      footer={<>Setting up for the first time? <Link href="/register" className="link">Create the owner account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input type="email" name="email" value={form.email} onChange={set} required autoFocus autoComplete="email" className="input" /></Field>
        <Field label="Password"><PasswordInput name="password" value={form.password} onChange={set} required autoComplete="current-password" /></Field>
        {error && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 text-bad">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthScreen>
  );
}
