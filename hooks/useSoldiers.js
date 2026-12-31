'use client';

import { useEffect, useState } from 'react';
import { soldiersAPI } from '../lib/api';

// Whether the soldiers are switched on for this person, whether they may change the switch, and what they have to confirm.
export function useSoldiers(signedIn) {
  const [state, setState] = useState({ on: false, manages: false, waiting: 0 });
  useEffect(() => {
    if (!signedIn) return undefined;
    const load = () => soldiersAPI.on().then((res) => setState(res.data.data)).catch(() => {});
    load();
    window.addEventListener('soldiers-changed', load);
    return () => window.removeEventListener('soldiers-changed', load);
  }, [signedIn]);
  return state;
}
