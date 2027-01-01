'use client';

import AuthScreen from './AuthScreen';
import PasswordForm from './PasswordForm';

// Shown instead of every page until somebody has replaced the password they were given.
export default function ChoosePassword({ user, onDone, onSignOut }) {
  return (
    <AuthScreen title={`Welcome, ${user.name.split(' ')[0]}`} description="Choose your own password to continue. The one you were given stops working then.">
      <PasswordForm first onDone={onDone} />
      <button type="button" onClick={onSignOut} className="btn-quiet mt-4">Sign out</button>
    </AuthScreen>
  );
}
