'use client';

import { useState } from 'react';
import { policiesAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { POLICY_CATEGORIES, nameIn } from '../../lib/hr';
import { localToday, shortDate } from '../../lib/people';
import { Badge, Card, Empty, LoadError, Loading } from '../ui';
import PolicyText from './PolicyText';

const mustRead = (p) => p.mustConfirm && !p.confirmedAt;

function Status({ policy: p }) {
  if (p.confirmedAt) return <Badge tone="good" dot>Confirmed {shortDate(p.confirmedAt)}</Badge>;
  if (!p.mustConfirm) return null;
  const late = p.confirmBy < localToday();
  return <Badge tone={late ? 'bad' : 'warn'} dot>{late ? 'Overdue since' : 'Confirm by'} {shortDate(p.confirmBy)}</Badge>;
}

export default function MyPolicies() {
  const { data, failed, busy, load, run } = useRecords(policiesAPI.mine);
  const [open, setOpen] = useState(null);
  if (failed) return <LoadError what="the policies" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  if (!data.length) return <Card flush><Empty title="No policies yet">Company policies show up here once HR publishes them.</Empty></Card>;
  return (
    <Card flush>
      <ul className="divide-y divide-line">
        {data.map((p) => (
          <li key={p._id}>
            <button type="button" aria-expanded={open === p._id} onClick={() => setOpen(open === p._id ? null : p._id)} className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-canvas">
              <span className="min-w-0"><span className="block break-words font-medium">{p.title}</span><span className="block break-words text-[13px] text-ink-3">{p.summary || nameIn(POLICY_CATEGORIES, p.category)}</span></span>
              <Status policy={p} />
            </button>
            {open === p._id && (
              <div className="border-t border-line px-5 py-5">
                <p className="mb-4 text-[13px] text-ink-3">Version {p.version}, {shortDate(p.publishedAt)}</p>
                {p.changeNote && <p className="mb-5 rounded-lg bg-canvas px-4 py-3 text-ink-2">What changed: {p.changeNote}</p>}
                <PolicyText text={p.body} />
                {mustRead(p) && <button type="button" disabled={busy} onClick={() => run(() => policiesAPI.confirm(p._id, p.version), 'Thank you, confirmed')} className="btn-primary mt-6">I have read this and will follow it</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
