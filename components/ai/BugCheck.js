'use client';

import Link from 'next/link';
import { aiAPI } from '../../lib/api';
import { BUG_LABELS, devLink } from '../../lib/development';
import Ask from './Ask';

// Before a bug is reported: the same one may be known already, and a developer may miss something.
export default function BugCheck({ form }) {
  const { project, title, steps, expected, actual, where } = form;
  return (
    <Ask label="Is it known already?" disabled={!project || !title.trim()} call={() => aiAPI.checkBug({ project, title, steps, expected, actual, where })}>
      {(a) => (
        <>
          {a.similar.length ? (
            <>
              <p className="font-medium">This may be the same:</p>
              <ul className="mt-1 space-y-2">{a.similar.map((b) => <li key={b._id}>{b.here ? <Link href={devLink('bugs', b._id)} target="_blank" className="link">{b.title}</Link> : <span className="font-medium">{b.title}</span>}<span className="block text-[13px] text-ink-3">{BUG_LABELS[b.status]}. {b.why}</span></li>)}</ul>
            </>
          ) : <p className="font-medium">Nobody has reported this on the project yet.</p>}
          {a.missing.length > 0 && <><p className="mt-3 font-medium">A developer will ask:</p><ul className="mt-1 list-disc space-y-1 pl-5">{a.missing.map((m) => <li key={m}>{m}</li>)}</ul></>}
        </>
      )}
    </Ask>
  );
}
