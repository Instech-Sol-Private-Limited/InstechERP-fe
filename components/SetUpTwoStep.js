'use client';

import { TwoStepSetup } from './account/TwoStep';
import AuthScreen from './AuthScreen';

// Shown instead of every page while the company asks for two-step sign-in and somebody has not set it up yet.
export default function SetUpTwoStep({ onDone, onSignOut }) {
  return (
    <AuthScreen title="One more step" description="The company asks for two-step sign-in. It takes a minute, with your phone in your hand.">
      <TwoStepSetup onDone={onDone} />
      <button type="button" onClick={onSignOut} className="btn-quiet mt-4">Sign out</button>
    </AuthScreen>
  );
}
