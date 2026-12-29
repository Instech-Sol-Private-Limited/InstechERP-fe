'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthScreen from '../../components/AuthScreen';
import PasswordInput from '../../components/PasswordInput';
import { Field } from '../../components/RecordForm';
import { useAuth } from '../../contexts/AuthContext';
import { errorText } from '../../lib/people';

const CURRENCIES = [
  ['USD', 'US Dollar (USD)'],
  ['EUR', 'Euro (EUR)'],
  ['GBP', 'British Pound (GBP)'],
  ['PKR', 'Pakistani Rupee (PKR)'],
  ['INR', 'Indian Rupee (INR)'],
  ['CAD', 'Canadian Dollar (CAD)'],
  ['AUD', 'Australian Dollar (AUD)'],
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', currency: 'USD' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await register(form.name, form.email, form.password, form.currency);
      router.push('/dashboard');
    } catch (err) {
      setError(errorText(err, 'Could not create the account. Try again in a moment.'));
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      title="Create the owner account"
      description="This is the first account. It becomes the Super Admin and adds everyone else."
      footer={<>Already have an account? <Link href="/login" className="link">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><input name="name" value={form.name} onChange={set} required autoFocus autoComplete="name" className="input" /></Field>
        <Field label="Email"><input type="email" name="email" value={form.email} onChange={set} required autoComplete="email" className="input" /></Field>
        <Field label="Password" hint="At least 6 characters"><PasswordInput name="password" value={form.password} onChange={set} required minLength={6} autoComplete="new-password" /></Field>
        <Field label="Preferred currency">
          <select name="currency" value={form.currency} onChange={set} className="input">
            {CURRENCIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {error && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 text-bad">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? 'Creating…' : 'Create account'}</button>
      </form>
    </AuthScreen>
  );
}
