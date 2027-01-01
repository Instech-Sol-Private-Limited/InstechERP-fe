'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { activityAPI } from '../../lib/api';

// One page of a log. Typing waits a moment, and only the newest answer counts.
export function useLog(which, filters) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const asked = JSON.stringify(filters);
  const last = useRef(asked);

  const load = useCallback(async (at) => {
    turn.current += 1;
    const mine = turn.current;
    setFailed(false);
    const wanted = Object.fromEntries(Object.entries({ ...JSON.parse(asked), page: at }).filter(([, v]) => v));
    try {
      const res = await activityAPI[which](wanted);
      if (mine === turn.current) setData(res.data.data);
    } catch {
      if (mine === turn.current) setFailed(true);
    }
  }, [which, asked]);

  useEffect(() => {
    const changed = last.current !== asked;
    last.current = asked;
    if (changed && page !== 1) {
      setPage(1);
      return undefined;
    }
    const timer = setTimeout(() => load(page), changed ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, page, asked]);

  return { data, failed, page, setPage, load: () => load(page) };
}
