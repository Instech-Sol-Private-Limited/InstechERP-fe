'use client';

import { useEffect, useState } from 'react';
import AiSettings, { MODELS } from '../../../components/ai/AiSettings';
import Lessons from '../../../components/ai/Lessons';
import { MonthlyBars, SERIES } from '../../../components/charts';
import MonthPicker from '../../../components/MonthPicker';
import { Badge, BarList, Card, DataTable, Empty, LoadError, PageHeader, PageLoading, Person, Stat, Stats, Tabs } from '../../../components/ui';
import { useRecords } from '../../../hooks/useRecords';
import { AI_USES } from '../../../lib/ai';
import { aiAPI } from '../../../lib/api';
import { ROLE_LABELS } from '../../../lib/nav';
import { formatMoment } from '../../../lib/people';

// A question costs a part of a cent, so small amounts keep more digits.
const dollars = (n) => (n > 0 && n < 0.01 ? '< $0.01' : `$${n.toFixed(2)}`);
const share = (value) => (value === null ? '—' : `${value}%`);
const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`;

function Setup() {
  return (
    <div className="mb-6 rounded-lg bg-warn-tint px-5 py-4">
      <p className="font-semibold text-warn">The AI is not switched on yet</p>
      <p className="mt-0.5 text-ink-2">It needs a key from the <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="link">Claude Console</a>. Then run <code className="rounded bg-surface px-1.5 py-0.5">npm run setup-ai</code> in the backend folder on the server.</p>
    </div>
  );
}

function Use({ data: d, onMonth, busy, run }) {
  const { limitUSD: limit } = d.settings;
  const current = d.month === d.thisMonth;
  const part = Math.min(Math.round((d.spent / limit) * 100), 100);
  const rows = (list, name) => list.map((g) => ({ label: `${name(g.key)}, ${times(g.uses)}`, value: g.cost }));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={d.month} onChange={onMonth} max={d.thisMonth} />
        <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noreferrer" className="link">Add credit in the Claude Console</a>
      </div>
      <div>
        <Stats>
          <Stat label={current ? 'Cost this month' : 'Cost in this month'} value={dollars(d.cost)} note={`${dollars(d.before.cost)} the month before`} tone={current && part >= 100 ? 'bad' : undefined} />
          <Stat label="By the end of the month" value={d.expected === null ? '—' : dollars(d.expected)} note={d.expected !== null ? 'At this pace' : current ? 'Shown from the 5th of the month' : 'The month is over'} tone={d.expected > limit ? 'bad' : undefined} />
          <Stat label="Used" value={times(d.uses)} note={`By ${d.people.filter((p) => p._id && p.uses).length} of ${d.people.filter((p) => p._id).length} people`} />
          <Stat label="Texts that were used" value={share(d.results.now.used)} note={d.results.now.good === null ? 'This month. Nobody rated an answer yet' : `This month. ${d.results.now.good}% of rated answers were good`} />
        </Stats>
        {current && (
          <div className="mt-3 flex items-center gap-3 px-1" role="img" aria-label={`${part}% of the monthly limit is used`}>
            <div className="h-2 flex-1 overflow-hidden rounded bg-[#E1E5E3]"><div className={`h-full rounded ${part >= 100 ? 'bg-bad' : part >= 80 ? 'bg-[#BF7E1E]' : 'bg-brand'}`} style={{ width: `${Math.max(part, d.spent ? 1 : 0)}%` }} /></div>
            <p className="shrink-0 text-[13px] text-ink-2">{part}% of ${limit}</p>
          </div>
        )}
      </div>
      {!d.uses ? <Card><Empty title="Nobody used the AI in this month">The cost and who uses it show up here.</Empty></Card> : (
        <>
          <Card title="Cost by day"><MonthlyBars label="Cost of the AI by day" first="Day" height={200} data={d.days.map((x) => ({ name: String(Number(x.day.slice(8))), cost: x.cost, uses: x.uses }))} series={[{ key: 'cost', name: 'Cost', color: SERIES.income }]} format={dollars} axis={(n) => `$${n < 0.1 && n ? n.toFixed(3) : n.toFixed(2)}`} /></Card>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="What for"><BarList rows={rows(d.features, (k) => AI_USES[k])} format={dollars} /></Card>
            <Card title="Where"><BarList rows={rows(d.departments, (k) => k)} format={dollars} /></Card>
            <Card title="Which model"><BarList rows={rows(d.models, (k) => MODELS[k] || k)} format={dollars} /></Card>
          </div>
        </>
      )}
      <Card title="Who" flush>
        <DataTable
          label="Use of the AI by person"
          rows={d.people}
          rowKey={(p) => p._id || 'erp'}
          columns={[
            { label: 'Name', cell: (p) => (p._id ? <Person name={p.name} detail={ROLE_LABELS[p.role] || p.role} /> : <span className="font-medium">{p.name}</span>) },
            { label: 'Used', right: true, cell: (p) => times(p.uses) },
            { label: 'Cost', right: true, cell: (p) => (p.uses ? dollars(p.cost) : '—') },
            { label: 'Good answers', right: true, cell: (p) => (p.rated ? `${Math.round((p.good / p.rated) * 100)}%` : '—') },
            { label: 'Last used', cell: (p) => (p.last ? formatMoment(p.last) : '—') },
            { label: 'May use it', cell: (p) => (!p._id ? '—' : p.blocked ? <Badge tone="bad" dot>No</Badge> : <Badge tone="good" dot>Yes</Badge>) },
          ]}
          actions={(p) => p._id && <button type="button" disabled={busy} aria-label={`${p.blocked ? 'Switch on' : 'Switch off'} for ${p.name}`} onClick={() => run(() => aiAPI.allow(p._id, p.blocked), p.blocked ? `${p.name} can use the AI again` : `The AI is off for ${p.name}`)} className="btn-quiet btn-sm">{p.blocked ? 'Switch on' : 'Switch off'}</button>}
        />
      </Card>
      {d.latest.length > 0 && (
        <Card title="Latest" description="Only what it was used for. The texts are not kept" flush>
          <DataTable
            label="Latest use of the AI"
            sortable={false}
            rows={d.latest}
            columns={[
              { label: 'When', cell: (u) => formatMoment(u.at) },
              { label: 'Who', cell: (u) => u.name },
              { label: 'What for', cell: (u) => AI_USES[u.feature] },
              { label: 'Where', cell: (u) => u.department },
              { label: 'Cost', right: true, cell: (u) => dollars(u.cost) },
            ]}
          />
        </Card>
      )}
    </div>
  );
}

// Everything about the AI in one place, for the Super Admin and the Operations Manager.
export default function AiUsePage() {
  const [tab, setTab] = useState('use');
  const [month, setMonth] = useState('');
  const { data, failed, busy, load, run } = useRecords(() => aiAPI.usage(month || undefined));
  const learned = useRecords(() => aiAPI.get());
  useEffect(() => { if (month) load(true); }, [month, load]);
  if (failed || learned.failed) return <LoadError what="the use of the AI" onRetry={() => { load(); learned.load(); }} />;
  if (!data || !learned.data) return <PageLoading />;
  const suggested = learned.data.company.filter((l) => l.status === 'suggested').length;
  return (
    <>
      <PageHeader description="What the AI is used for, what it costs, and what it may do." />
      {!data.ready && <Setup />}
      <Tabs className="mb-6" value={tab} onChange={setTab} items={[['use', 'Use and cost'], ['settings', 'Settings'], ['learned', 'What it learned', suggested || undefined]]} />
      {tab === 'use' && <Use data={data} onMonth={setMonth} busy={busy} run={run} />}
      {tab === 'settings' && <AiSettings key={JSON.stringify(data.settings)} settings={data.settings} prices={data.prices} standard={data.standard} busy={busy} run={run} />}
      {tab === 'learned' && <Lessons forAll lessons={learned.data.company} busy={learned.busy} run={learned.run} />}
    </>
  );
}
