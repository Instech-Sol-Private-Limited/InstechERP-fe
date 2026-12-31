'use client';

import { useEffect, useState } from 'react';
import { cardsAPI } from '../lib/api';

// Whether the cards are switched on for this person, whether they may change the switch, and what they have to confirm.
export function useCards(signedIn) {
  const [state, setState] = useState({ on: false, manages: false, waiting: 0 });
  useEffect(() => {
    if (!signedIn) return undefined;
    const load = () => cardsAPI.on().then((res) => setState(res.data.data)).catch(() => {});
    load();
    window.addEventListener('cards-changed', load);
    return () => window.removeEventListener('cards-changed', load);
  }, [signedIn]);
  return state;
}
