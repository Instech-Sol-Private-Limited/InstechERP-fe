'use client';

import { useState } from 'react';
import { aiAPI } from '../../lib/api';
import Ask from './Ask';

const PARTS = ['summary', 'done', 'next', 'needed'];

// Turns what was done into words for the client, in all parts of the update at once.
export default function ClientWords({ project, form, set }) {
  const [before, setBefore] = useState(null);
  const now = Object.fromEntries(PARTS.map((key) => [key, form[key]]));
  const write = async () => {
    const res = await aiAPI.clientUpdate({ project, ...now });
    setBefore(now);
    set(res.data.data.values);
    aiAPI.use(res.data.data.use, { used: true }).catch(() => {});
    return res;
  };
  return (
    <Ask feature="text" label="Write it for the client" again="Write it again" busyLabel="Writing…" disabled={!PARTS.some((key) => String(form[key] || '').trim())} call={write}>
      {() => (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {before ? <p><span className="font-semibold text-brand">Written below.</span> Please check it before you save.</p> : <p>Your own words are back.</p>}
          {before && <button type="button" onClick={() => { set(before); setBefore(null); }} className="btn-quiet btn-sm">Undo</button>}
        </div>
      )}
    </Ask>
  );
}
