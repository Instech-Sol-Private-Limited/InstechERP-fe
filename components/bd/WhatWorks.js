'use client';

import { aiAPI, bdAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { shortDate } from '../../lib/people';
import Ask from '../ai/Ask';
import { Card, DataTable, Empty, LoadError, Loading } from '../ui';

const percent = (n) => (n === null ? '—' : `${n}%`);

// What came of the proposals of the last six months, by how they were written.
export default function WhatWorks() {
  const { data, failed, load } = useRecords(bdAPI.results);
  if (failed) return <LoadError what="what wins proposals" onRetry={load} />;
  if (!data) return <Card title="What wins proposals"><Loading /></Card>;
  const { all, groups, lost, enough } = data;
  const rows = groups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.title })));
  const enoughToAsk = all.sent >= enough * 2;
  return (
    <Card title="What wins proposals" description={`Sent from ${shortDate(data.from)} to ${shortDate(data.to)}. ${all.sent} sent, ${percent(all.replyRate)} answered, ${percent(all.winRate)} won`} flush>
      {enoughToAsk && (
        <Ask label="What can we learn from this?" again="Ask again" busyLabel="Reading the figures…" call={aiAPI.explainProposals} className="border-b border-line px-5 py-3">
          {(a) => (a.points.length ? <ul className="space-y-3">{a.points.map((p) => <li key={p.title}><p className="font-medium">{p.title}</p><p className="text-ink-2">{p.why}</p></li>)}</ul> : <p>The differences are too small to learn from yet.</p>)}
        </Ask>
      )}
      <DataTable
        label="What wins proposals" rows={rows} rowKey={(r) => `${r.group} ${r.label}`} empty={<Empty title="Not enough proposals yet">Log proposals with how they were written, and this fills itself.</Empty>}
        columns={[
          { label: 'What', cell: (r) => <span><span className="block font-medium">{r.label}</span><span className="block text-[13px] text-ink-3">{r.group}</span></span> },
          { label: 'Sent', right: true, cell: (r) => r.sent },
          { label: 'Answered', right: true, cell: (r) => <span className={r.few ? 'text-ink-3' : ''}>{percent(r.replyRate)}</span> },
          { label: 'Won', right: true, cell: (r) => <span className={r.few ? 'text-ink-3' : ''}>{percent(r.winRate)}</span> },
        ]}
      />
      {(lost.length > 0 || rows.some((r) => r.few)) && (
        <div className="space-y-1 border-t border-line px-5 py-3 text-[13px] text-ink-3">
          {rows.some((r) => r.few) && <p>Grey figures come from fewer than {enough} proposals, so they say little.</p>}
          {lost.length > 0 && <p>Why clients were lost: {lost.map((l) => `${l.label} (${l.count})`).join(', ')}</p>}
        </div>
      )}
    </Card>
  );
}
