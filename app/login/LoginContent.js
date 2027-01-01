'use client';

import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthScreen from '../../components/AuthScreen';
import PasswordInput from '../../components/PasswordInput';
import { CodeInput } from '../../components/account/TwoStep';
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
  const { login, verify } = useAuth();
  const [ticket, setTicket] = useState(''); // the password was right, and the code from the phone comes next
  const [code, setCode] = useState('');
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const fields = useRef(null);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { user, ticket: next } = ticket ? await verify(ticket, code) : await login(form.email, form.password);
      if (next) {
        setTicket(next);
        setLoading(false);
        return;
      }
      const home = homeFor(user);
      router.push(isPortalUser(user) ? home : safeRedirect(params.get('redirect')) || home);
    } catch (err) {
      setError(errorText(err, err.response ? 'Could not sign in. Check your email and password.' : 'Could not reach the server. Try again in a moment.'));
      setLoading(false);
      if (ticket) {
        setCode('');
        if (err.response?.status === 401) setTicket(''); // it took too long
      } else if (err.response?.status === 401) fields.current?.elements.password.select();
    }
  };

  const problem = error && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2 text-bad">{error}</p>;
  if (ticket) {
    return (
      <AuthScreen title="Check your phone" description="Enter the code that your authenticator app shows for Instech ERP" footer={<><p className="font-medium text-ink">Lost your phone?</p><p className="mt-1">Enter one of your recovery codes instead. Without those, ask HR or the Operations Manager.</p></>}>
        <form key="code" onSubmit={submit} className="space-y-5 [&_.input]:h-12 [&_.input]:text-base">
          <Field label="Code"><CodeInput autoFocus value={code} onChange={(e) => setCode(e.target.value)} /></Field>
          {problem}
          <button disabled={loading} className="btn-primary h-12 w-full text-base sm:h-12">{loading ? 'Checking…' : 'Sign in'}</button>
          <button type="button" onClick={() => { setTicket(''); setCode(''); setError(''); setForm({ ...form, password: '' }); }} className="btn-quiet w-full">Back</button>
        </form>
      </AuthScreen>
    );
  }
  return (
    <AuthScreen
      title="Welcome back"
      description="Sign in to Instech ERP"
      footer={<><p className="font-medium text-ink">Forgot your password, or no login yet?</p><p className="mt-1">Ask HR. They can give you a one-time password.</p></>}
    >
      <form ref={fields} onSubmit={submit} className="space-y-5 [&_.input]:h-12 [&_.input]:text-base">
        <Field label="Company email"><input type="email" name="email" value={form.email} onChange={set} required autoFocus autoComplete="email" className="input" /></Field>
        <Field label="Password"><PasswordInput name="password" value={form.password} onChange={set} required autoComplete="current-password" /></Field>
        {problem}
        <button disabled={loading} className="btn-primary h-12 w-full text-base sm:h-12">{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthScreen>
  );
}
