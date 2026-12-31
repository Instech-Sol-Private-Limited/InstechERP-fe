'use client';

import { useEffect, useState } from 'react';
import { avatarsAPI } from '../lib/api';

// Whether the avatars are switched on for this person, whether they may change the switch, and what they have to confirm.
export function useAvatars(signedIn) {
  const [state, setState] = useState({ on: false, manages: false, waiting: 0 });
  useEffect(() => {
    if (!signedIn) return undefined;
    const load = () => avatarsAPI.on().then((res) => setState(res.data.data)).catch(() => {});
    load();
    window.addEventListener('avatars-changed', load);
    return () => window.removeEventListener('avatars-changed', load);
  }, [signedIn]);
  return state;
}
