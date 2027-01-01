'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { aiAPI } from '../lib/api';

const KEEP = 5 * 60 * 1000;
let last = { user: null, at: 0, answer: null };
export const forgetAi = () => { last = { user: null, at: 0, answer: null }; };

// What the AI may be used for by this person, or null. Many forms ask at once, so one answer is kept for a while.
export function useAi() {
  const { user } = useAuth();
  const id = user?._id;
  const [ai, setAi] = useState(null);
  useEffect(() => {
    if (!id) return undefined;
    let here = true;
    if (last.user !== id || Date.now() - last.at > KEEP) last = { user: id, at: Date.now(), answer: aiAPI.status().then((res) => res.data.data).catch(() => { forgetAi(); return null; }) };
    last.answer.then((a) => here && setAi(a));
    return () => { here = false; };
  }, [id]);
  // Nobody signed in, so the last answer no longer counts.
  return id ? ai : null;
}
