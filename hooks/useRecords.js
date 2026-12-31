'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { loadFrom } from '../lib/api';
import { errorText } from '../lib/people';

// Loads a list, and runs changes that are followed by a fresh copy of it.
export function useRecords(fetcher) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(fetcher);
  latest.current = fetcher;

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData((await loadFrom('new', () => latest.current())).data.data);
    } catch {
      setFailed(true);
    }
  }, []);
  // What was here last time shows at once, until the answer of the server replaces it.
  useEffect(() => {
    let waiting = true;
    loadFrom('old', () => latest.current()).then((res) => waiting && setData((now) => now ?? res.data.data)).catch(() => {});
    load().finally(() => {
      waiting = false;
    });
  }, [load]);

  // Says whether it worked.
  const run = useCallback(async (call, message) => {
    setBusy(true);
    try {
      await call();
      if (message) toast.success(message);
      return true;
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
      return false;
    } finally {
      await load();
      setBusy(false);
      window.dispatchEvent(new Event('approvals-changed'));
    }
  }, [load]);

  return { data, failed, busy, load, run };
}
