'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import AiSettings from '../../components/ai/AiSettings';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats } from '../../components/ui';
import { useRecords } from '../../hooks/useRecords';
import { AI_PLACES } from '../../lib/ai';
import { aiAPI } from '../../lib/api';

const FROM = { told: 'You told it', feedback: 'From what you said about its texts', edits: 'You often shorten its texts', colleagues: 'Several people have this' };

function Lesson({ lesson: l, shared, busy, run, canChange }) {
  const suggested = l.status === 'suggested';
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5">
      <div className="min-w-0 flex-1 basis-60">
        <p className={`break-words ${l.status === 'off' ? 'text-ink-3 line-through' : 'font-medium'}`}>{l.text}</p>
        <p className="text-[13px] text-ink-3">{AI_PLACES[l.feature]}. {shared && l.from === 'told' ? 'Added by hand' : FROM[l.from]}</p>
      </div>
      {canChange && (
        <div className="flex items-center gap-2">
          {suggested && <Badge tone="info" dot>Suggestion</Badge>}
          {suggested && <button type="button" disabled={busy} onClick={() => run(() => aiAPI.setLesson(l._id, 'on'), 'Everybody\'s texts follow this now')} className="btn-primary btn-sm">Use for everybody</button>}
          <button type="button" disabled={busy} onClick={() => run(() => aiAPI.setLesson(l._id, l.status === 'off' ? 'on' : 'off'))} className="btn-quiet btn-sm">{suggested ? 'No' : l.status === 'off' ? 'Switch on' : 'Switch off'}</button>
          {l.from === 'told' && <IconButton icon={Trash2} label="Delete" disabled={busy} onClick={() => run(() => aiAPI.deleteLesson(l._id), 'Forgotten')} />}
        </div>
      )}
    </li>
  );
}

function AddLesson({ forAll, busy, run }) {
  const [text, setText] = useState('');
  const [feature, setFeature] = useState('');
  const add = async (e) => {
    e.preventDefault();
    if (await run(() => aiAPI.addLesson({ text: text.trim(), feature, forAll }), 'It will remember that')) setText('');
  };
  return (
    <form onSubmit={add} className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
      <input required aria-label="What it should remember" maxLength={300} placeholder={forAll ? 'Always write amounts in USD' : 'End my emails with Kind regards'} value={text} onChange={(e) => setText(e.target.value)} className="input min-w-0 flex-1 basis-60" />
      <select aria-label="Where" value={feature} onChange={(e) => setFeature(e.target.value)} className="input w-auto">{Object.entries(AI_PLACES).filter(([k]) => forAll || k !== 'analysis').map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
      <button disabled={busy || !text.trim()} className="btn-secondary">Remember this</button>
    </form>
  );
}

const share = (value) => (value === null ? '—' : `${value}%`);
const before = (value) => (value === null ? 'No figure for last month' : `${value}% last month`);

export default function AiPage() {
  const { data, failed, busy, load, run } = useRecords(() => aiAPI.get());
  if (failed) return <LoadError what="the AI help" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { ready, full, mine, company, results: { now, before: then }, settings } = data;
  const list = (rows, shared) => <ul className="divide-y divide-line">{rows.map((l) => <Lesson key={l._id} lesson={l} shared={shared} busy={busy} run={run} canChange={!shared || full} />)}</ul>;
  return (
    <>
      <PageHeader title="AI help" description="Look for the AI help button when you write an email, a document or a request. It learns from what you change and what you tell it." />
      <div className="space-y-6">
        {!ready && (
          <div className="rounded-lg bg-warn-tint px-5 py-4">
            <p className="font-semibold text-warn">The AI is not switched on yet</p>
            <p className="mt-0.5 text-ink-2">{full ? <>It needs a key from the <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="link">Claude Console</a>. Then run <code className="rounded bg-surface px-1.5 py-0.5">npm run setup-ai</code> in the backend folder on the server.</> : 'The Super Admin has to set it up first.'}</p>
          </div>
        )}
        {(now.asked > 0 || then.asked > 0) && (
          <Stats columns={full ? 4 : 3}>
            <Stat label={full ? 'Texts written this month, by everybody' : 'Texts written for you this month'} value={now.asked} note={`${then.asked} last month`} />
            <Stat label="Used" value={share(now.used)} note={before(then.used)} />
            <Stat label="Left as it was" value={share(now.kept)} note={now.kept === null && then.kept === null ? 'Counted when you send it' : before(then.kept)} />
            {full && <Stat label="Cost this month" value={`$${data.spentUSD.toFixed(2)}`} note={`It stops at $${settings.limitUSD}`} tone={data.spentUSD >= settings.limitUSD ? 'bad' : undefined} />}
          </Stats>
        )}
        <Card title="What it remembers for you" description="Only you see this" flush>
          {mine.length ? list(mine) : <Empty title="Nothing yet">Tell it how you like your texts, or press the thumbs below an answer.</Empty>}
          <AddLesson busy={busy} run={run} />
        </Card>
        {(full || company.length > 0) && (
          <Card title="For everybody" description={full ? 'Everybody\'s texts follow these' : 'Set by the management'} flush>
            {company.length ? list(company, true) : <Empty title="Nothing yet">When three people want the same thing, it is suggested here.</Empty>}
            {full && <AddLesson forAll busy={busy} run={run} />}
          </Card>
        )}
        {full && <AiSettings key={JSON.stringify(settings)} settings={settings} busy={busy} run={run} />}
      </div>
    </>
  );
}
