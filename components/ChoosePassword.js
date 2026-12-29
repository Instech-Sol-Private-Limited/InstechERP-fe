'use client';

import Brand from './Brand';
import PasswordForm from './PasswordForm';

// Shown instead of every page until somebody has replaced the password they were given.
export default function ChoosePassword({ user, onDone, onSignOut }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Brand />
      <h1 className="mt-8 text-2xl">Welcome, {user.name.split(' ')[0]}</h1>
      <p className="mb-6 mt-2 text-ink-2">Choose your own password to continue. The one you were given stops working then.</p>
      <PasswordForm first onDone={onDone} />
      <button type="button" onClick={onSignOut} className="btn-quiet mt-4 self-start">Sign out</button>
    </main>
  );
}
