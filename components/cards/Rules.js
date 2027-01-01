'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { PARTS, RANKS, RULES, TIERS } from '../../lib/cards';
import { formatDay, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { Mark } from '../Brand';
import RecordForm from '../RecordForm';
import { Card, DataTable, LoadError, PageLoading, Person, SearchInput, Segmented } from '../ui';

const MODES = [['all', 'Everybody'], ['some', 'Chosen people'], ['off', 'Nobody']];

// Who has a card. It works at once.
function Switch({ data, busy, run }) {
  const [mode, setMode] = useState(data.mode);
  const [chosen, setChosen] = useState(data.chosen.map(String));
  const [shows, setShows] = useState(data.showSuits);
  const [query, setQuery] = useState('');
  const saved = JSON.stringify([data.mode, data.chosen, data.showSuits]);
  useEffect(() => {
    setMode(data.mode);
    setChosen(data.chosen.map(String));
    setShows(data.showSuits);
  }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const departments = [...new Set(data.people.map((p) => p.department).filter(Boolean))].sort();
  const toggle = (ids, on) => setChosen((now) => (on ? [...new Set([...now, ...ids])] : now.filter((id) => !ids.includes(id))));
  const same = mode === data.mode && shows === data.showSuits && (mode !== 'some' || [...chosen].sort().join() === data.chosen.map(String).sort().join());
  const save = async () => {
    await run(() => cardsAPI.saveSettings({ mode, showSuits: shows, ...(mode === 'some' && { people: chosen }) }), 'Saved');
    window.dispatchEvent(new Event('cards-changed'));
  };
  const people = data.people.filter((p) => `${p.name} ${p.job} ${p.department}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Card title="Who has a card" description="Only you and the other management see this part" action={<button type="button" disabled={busy || same || (mode === 'some' && !chosen.length)} onClick={save} className="btn-primary">Save</button>}>
      <Segmented label="Who has a card" value={mode} onChange={setMode} items={MODES} />
      <p className="mt-3 text-ink-2">{{ all: 'Every active employee takes part.', some: 'Only the people you choose take part. This is a good way to try it with one team first.', off: 'The cards and points are hidden for everybody. Nothing that was earned is lost.' }[mode]}</p>
      {mode === 'some' && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {departments.map((d) => {
              const ids = data.people.filter((p) => p.department === d).map((p) => p._id);
              const on = ids.every((id) => chosen.includes(id));
              return <button key={d} type="button" aria-pressed={on} onClick={() => toggle(ids, !on)} className={`h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors ${on ? 'border-brand bg-brand-tint text-brand' : 'border-line-2 hover:bg-canvas'}`}>{d}</button>;
            })}
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search people" />
          <ul className="mt-3 grid max-h-80 gap-x-6 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((p) => <li key={p._id}><label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-canvas"><input type="checkbox" checked={chosen.includes(p._id)} onChange={(e) => toggle([p._id], e.target.checked)} className="h-[18px] w-[18px] accent-brand" /><Person name={p.name} detail={p.job} /></label></li>)}
          </ul>
          <p className="mt-2 text-[13px] text-ink-3">{plural(chosen.length, 'person', 'people')} chosen</p>
        </div>
      )}
      {mode !== 'off' && <label className="mt-5 flex cursor-pointer items-center gap-3"><input type="checkbox" checked={shows} onChange={(e) => setShows(e.target.checked)} className="h-[18px] w-[18px] accent-brand" /> Colleagues see each other&apos;s card of the month</label>}
    </Card>
  );
}

const toForm = (r) => ({
  teamGoal: r.teamGoal,
  ...Object.fromEntries(Object.entries(r.points).map(([k, n]) => [`p_${k}`, n])),
  ...Object.fromEntries(r.cut.map((n, i) => [`c_${i}`, n])),
  ...Object.fromEntries(r.weights.flatMap((w, i) => w.map((n, j) => [`w_${i}_${j}`, n]))),
});
const fromForm = (f) => ({
  teamGoal: Number(f.teamGoal),
  points: Object.fromEntries(Object.keys(RULES).map((k) => [k, Number(f[`p_${k}`])])),
  cut: [0, 1, 2, 3].map((i) => Number(f[`c_${i}`])),
  weights: RANKS.map((_, i) => PARTS.map((__, j) => Number(f[`w_${i}_${j}`]))),
});
const number = (name, label, max, more = {}) => ({ name, label, type: 'number', required: true, step: 1, max, ...more });

function EditRules({ data, onClose, onSaved }) {
  return (
    <RecordForm
      title="Change the rules"
      description={`They start on ${formatDay(data.startsOn)}, so nobody loses points in the middle of a month`}
      initial={toForm(data.next?.weights ? data.next : data)}
      onClose={onClose}
      onSave={async (form) => {
        await cardsAPI.saveRules(fromForm(form));
        toast.success(`The new rules start on ${formatDay(data.startsOn)}`);
        onSaved();
      }}
      sections={(form) => [
        { title: 'Points each card needs in a month', fields: TIERS.slice(1).map((s, i) => number(`c_${i}`, s.name, 100, { min: 1 })) },
        { title: 'The team goal', fields: [number('teamGoal', 'Finished tasks a week', 500, { min: 1 })] },
        ...PARTS.slice(0, 4).map(([name], part) => ({ title: `Points for ${name.toLowerCase()}`, more: true, fields: Object.keys(RULES).filter((k) => data.parts[k] === part).map((k) => number(`p_${k}`, RULES[k], 20)) })),
        ...RANKS.map((r, i) => ({ title: `Most points: ${r.name}`, about: `${PARTS.reduce((n, _, j) => n + (Number(form[`w_${i}_${j}`]) || 0), 0)} of 100 shared out`, more: true, fields: PARTS.map(([name], j) => number(`w_${i}_${j}`, name, j === 4 ? 60 : 100)) })),
      ]}
    />
  );
}

export default function Rules() {
  const { data, failed, busy, load, run } = useRecords(cardsAPI.rules);
  const [editing, setEditing] = useState(false);
  if (failed && !data) return <LoadError what="the rules" onRetry={load} />;
  if (!data) return <PageLoading />;
  const setRank = async (p, value) => {
    await run(() => cardsAPI.setRank(p._id, value === '' ? null : Number(value)), `Rank saved for ${p.name}`);
    window.dispatchEvent(new Event('cards-changed'));
  };
  return (
    <div className="space-y-6">
      {editing && <EditRules data={data} onClose={() => setEditing(false)} onSaved={load} />}
      {data.manages && <Switch data={data} busy={busy} run={run} />}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          ['The rank follows the job', 'It changes with a promotion, never with points.'],
          ['The card follows the month', 'You can earn up to 100 points a month. The card you reach is yours at once, and stays for the month after.'],
          ['The level follows your whole time', 'Every 100 points are a level, and each full month at the company adds 25 points. It never goes down.'],
        ].map(([title, text]) => <section key={title} className="card p-5"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-ink-2">{text}</p></section>)}
      </div>
      <Card title="The five cards" description="Points you need in one month">
        <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {TIERS.map((t, i) => (
            <li key={t.name}>
              <div className={`flex aspect-[1.586] items-start justify-between rounded-xl p-3.5 shadow-lift ${t.card}`}><Mark dark={t.dark} className="h-4" /></div>
              <p className="mt-2.5 font-semibold">{t.name}</p>
              <p className="text-[13px] text-ink-3">{i ? `From ${data.cut[i - 1]} points` : 'Where everybody starts'}</p>
            </li>
          ))}
        </ul>
      </Card>
      {data.next && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-info-tint px-5 py-3 text-info">
          <p className="font-medium">New rules start on {formatDay(`${data.next.from}-01`)}. This page still shows the ones that count now.</p>
          {data.manages && <button type="button" disabled={busy} onClick={() => run(cardsAPI.dropRules, 'The rules stay as they are')} className="btn-secondary btn-sm">Keep the old rules</button>}
        </div>
      )}
      <Card title="What gives points" description="Each piece of work counts once" action={data.manages && <button type="button" onClick={() => setEditing(true)} className="btn-secondary"><Pencil size={16} strokeWidth={1.75} /> Change the rules</button>}>
        <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
          {PARTS.map(([name], part) => (
            <section key={name}>
              <h3 className="mb-1 font-semibold">{name}</h3>
              {part === 4 ? <p className="text-ink-2">The share of your working days on which you came on time. Approved leave costs nothing. Where nobody records attendance, the other four parts make up the 100.</p> : (
                <ul className="divide-y divide-line">
                  {Object.keys(RULES).filter((k) => data.parts[k] === part && data.points[k] > 0).map((k) => <li key={k} className="flex justify-between gap-4 py-2"><span className="text-ink-2">{RULES[k]}</span><b className="shrink-0 text-brand">+{data.points[k]}</b></li>)}
                </ul>
              )}
            </section>
          ))}
          <section>
            <h3 className="mb-1 font-semibold">Kept fair</h3>
            <p className="text-ink-2">Long hours give nothing extra, nobody confirms their own work, and there is no list of best and worst. Only you, your manager, HR and the management see your points. They are not used for salaries.</p>
          </section>
        </div>
      </Card>
      <Card title="The most each part can give" description="It depends on the rank and always adds up to 100" flush>
        <DataTable label="Most points by rank" rowKey={(r) => r.name} rows={RANKS.map((r, i) => ({ ...r, weights: data.weights[i] }))} columns={[{ label: 'Rank', cell: (r) => <span className="font-medium">{r.name}</span> }, ...PARTS.map(([label], i) => ({ label, right: true, cell: (r) => r.weights[i] }))]} />
      </Card>
      {data.manages && (
        <Card title="Everybody's rank" description="It follows the designation. Choose another one where that does not fit." flush>
          <DataTable
            label="Ranks"
            rows={data.people}
            columns={[
              { label: 'Employee', cell: (p) => <Person name={p.name} detail={p.job} /> },
              { label: 'Department', cell: (p) => p.department || '—' },
              { label: 'Rank', cell: (p) => (
                <select aria-label={`Rank of ${p.name}`} disabled={busy} value={p.chosen ? p.rank : ''} onChange={(e) => setRank(p, e.target.value)} className="input w-full md:w-60">
                  <option value="">{RANKS[p.byJob].name}, by designation</option>
                  {RANKS.map((r, i) => <option key={r.name} value={i}>{r.name}</option>)}
                </select>
              ) },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
