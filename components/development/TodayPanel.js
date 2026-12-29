'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { developmentAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { dayText, isLate } from '../../lib/delivery';
import { formatDay, plural } from '../../lib/people';
import AttentionList from '../AttentionList';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, LoadError, PageHeader, PageLoading, Person, Stat, StatusBadge, Stats } from '../ui';

const PARTS = [['done', 'Done'], ['plan', 'Next'], ['blocked', 'In the way']];
const Update = ({ update }) => (
  <dl className="space-y-3">
    {PARTS.filter(([key]) => update[key]).map(([key, label]) => <div key={key}><dt className="text-[13px] text-ink-3">{label}</dt><dd className={`whitespace-pre-line break-words ${key === 'blocked' ? 'text-warn' : ''}`}>{update[key]}</dd></div>)}
  </dl>
);

function Mine({ data, run }) {
  const fixes = useAuth().user?.access?.bugs === 'full';
  const [writing, setWriting] = useState(false);
  const write = <button type="button" onClick={() => setWriting(true)} className={data.update ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}>{data.update ? <><Pencil size={14} strokeWidth={1.5} /> Edit</> : 'Write it'}</button>;
  return (
    <>
      {writing && (
        <RecordForm
          title="Daily update"
          description="Your project manager reads it, so nobody has to ask"
          submitLabel="Save"
          initial={Object.fromEntries(PARTS.map(([key]) => [key, (data.update || data.draft)[key] || '']))}
          onClose={() => setWriting(false)}
          onSave={(form) => run(() => developmentAPI.saveUpdate(form), 'Saved')}
          sections={[{ fields: [
            { name: 'done', label: 'What did you finish since the last update?', type: 'textarea', wide: true, optional: true, maxLength: 1500 },
            { name: 'plan', label: 'What will you work on today?', type: 'textarea', wide: true, required: true, maxLength: 1500 },
            { name: 'blocked', label: 'Is anything in your way?', type: 'textarea', wide: true, optional: true, maxLength: 1500 },
          ] }]}
        />
      )}
      <AttentionList items={data.items} />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card title="Your tasks" className="lg:col-span-3" action={<Link href="/portal?tab=work" className="link">My work</Link>} flush>
          {data.tasks.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {data.tasks.slice(0, 8).map((t) => (
                <li key={t._id} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div className="min-w-0"><p className="break-words font-medium">{t.title}</p><p className="text-[13px] text-ink-3">{t.project}{t.due && <>, <span className={isLate(t, data.today) ? 'text-bad' : ''}>{isLate(t, data.today) ? 'was due' : 'due'} {dayText(t.due)}</span></>}</p>{t.blocked && <p className="break-words text-[13px] text-warn">Waiting for: {t.blocked}</p>}</div>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          ) : <Empty title="No open tasks">Ask your project manager what comes next{fixes && ', or pick up a bug nobody is on'}.</Empty>}
          {data.checking > 0 && <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">{plural(data.checking, 'task')} handed in, waiting for a check.</p>}
        </Card>
        <Card title="Daily update" className="lg:col-span-2" action={write}>
          {data.update ? <Update update={data.update} /> : <p className="text-ink-3">Not written yet today. It starts with what is already in your tasks and hours.</p>}
        </Card>
      </div>
    </>
  );
}

function Team({ data }) {
  const { stats, people } = data;
  const missing = people.filter((p) => !p.update).length;
  return (
    <>
      <AttentionList items={data.items} />
      <Stats>
        <Stat label="Open bugs" value={stats.bugs} href="/development?tab=bugs" tone={stats.critical ? 'bad' : undefined} note={stats.critical ? `${stats.critical} critical` : 'None critical'} />
        <Stat label="Code waiting for a review" value={stats.reviews} href="/development?tab=reviews" note={stats.lateReviews ? `${stats.lateReviews} late` : 'None late'} />
        <Stat label="Fixes to test again" value={stats.retest} href="/development?tab=bugs" />
        <Stat label="Releases in 30 days" value={stats.live} href="/development?tab=releases" />
      </Stats>
      <Card title="Daily updates" description={people.length && missing ? `${plural(missing, 'person', 'people')} did not write one yet` : undefined} flush>
        {people.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {[...people].sort((a, b) => !!b.update?.blocked - !!a.update?.blocked || !!b.update - !!a.update).map((p) => (
              <li key={p._id} className="grid gap-3 px-5 py-4 md:grid-cols-[14rem_1fr]">
                <Person name={p.name} detail={p.designation} />
                {p.update ? <Update update={p.update} /> : <div><Badge>Not written yet</Badge></div>}
              </li>
            ))}
          </ul>
        ) : <Empty title="Nobody here yet">Give someone a designation from the dev team, and put them in your team or on your project.</Empty>}
      </Card>
    </>
  );
}

export default function TodayPanel() {
  const { data, failed, load, run } = useRecords(developmentAPI.today);
  if (failed) return <LoadError what="today" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      <PageHeader title={data.manages ? 'Development' : 'What to do next'} description={formatDay(data.today)} />
      <div className="space-y-6">{data.manages ? <Team data={data} /> : <Mine data={data} run={run} />}</div>
    </>
  );
}
