'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { skillsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { SKILL_LEVELS } from '../../lib/development';
import { labelOf } from '../../lib/projects';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty, IconButton, LoadError, PageHeader, PageLoading, Person, SearchInput } from '../ui';

const LEVEL_TONES = ['info', 'plain', 'plain', 'good'];

function Mine({ data, busy, run }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const remove = async (s) => {
    if (await confirm({ title: `Remove ${s.name}?`, action: 'Remove' })) run(() => skillsAPI.delete(s._id), 'Removed');
  };
  const add = <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add skill</button>;
  return (
    <>
      {editing && (
        <RecordForm
          title={editing._id ? editing.name : 'Add skill'}
          description="Your manager confirms it"
          initial={{ name: editing.name || '', level: editing.level ?? 2 }}
          onClose={() => setEditing(null)}
          onSave={(form) => run(() => skillsAPI.save(form), 'Saved')}
          sections={[{ fields: [
            !editing._id && { name: 'name', label: 'Skill', required: true, wide: true, maxLength: 60, list: 'skill-names', placeholder: 'React' },
            { name: 'level', label: 'How well', wide: true, options: SKILL_LEVELS },
            { name: 'names', wide: true, render: () => <datalist id="skill-names">{data.names.map((n) => <option key={n} value={n} />)}</datalist> },
          ] }]}
        />
      )}
      <PageHeader title="My skills" description="So you get work that fits, and time for what you want to learn" actions={add} />
      <Card flush>
        {data.skills.length ? (
          <ul className="divide-y divide-line">
            {data.skills.map((s) => (
              <li key={s._id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0"><p className="break-words font-medium">{s.name}</p><p className="text-[13px] text-ink-3">{labelOf(SKILL_LEVELS, s.level)}{s.level > 0 && (s.confirmed === null ? ', not confirmed yet' : s.confirmed === s.level ? `, confirmed by ${s.confirmedBy?.name || 'a manager'}` : `, ${s.confirmedBy?.name || 'your manager'} says: ${labelOf(SKILL_LEVELS, s.confirmed).toLowerCase()}`)}</p></div>
                <div className="flex shrink-0"><IconButton icon={Pencil} label={`Edit ${s.name}`} onClick={() => setEditing(s)} /><IconButton icon={Trash2} label={`Remove ${s.name}`} disabled={busy} onClick={() => remove(s)} /></div>
              </li>
            ))}
          </ul>
        ) : <Empty title="No skills yet">Add what you work with, and what you want to learn.</Empty>}
      </Card>
    </>
  );
}

function Team({ data, busy, run }) {
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(null);
  const words = query.trim().toLowerCase();
  const levelOf = (s) => s.confirmed ?? s.level;
  const people = data.people
    .map((p) => ({ ...p, skills: [...p.skills].sort((a, b) => levelOf(b) - levelOf(a)), best: Math.max(-1, ...p.skills.filter((s) => s.name.toLowerCase().includes(words)).map(levelOf)) }))
    .filter((p) => !words || p.best >= 0 || p.employeeName.toLowerCase().includes(words));
  // Looking for a skill lists whoever is best at it first.
  if (words) people.sort((a, b) => b.best - a.best);
  // What the work depends on one person for.
  const able = {};
  for (const p of data.people) for (const s of p.skills) if (levelOf(s) >= 2) able[s.name] = [...(able[s.name] || []), p.employeeName];
  const alone = Object.entries(able).filter(([, who]) => who.length === 1);
  return (
    <>
      {confirming && (
        <RecordForm
          title={`${confirming.name}, ${confirming.person}`}
          description={`They say: ${labelOf(SKILL_LEVELS, confirming.level).toLowerCase()}`}
          submitLabel="Confirm"
          initial={{ level: confirming.confirmed ?? confirming.level }}
          onClose={() => setConfirming(null)}
          onSave={(form) => run(() => skillsAPI.confirm(confirming._id, form.level), 'Confirmed')}
          sections={[{ fields: [{ name: 'level', label: 'What you see in their work', wide: true, options: SKILL_LEVELS.filter(([l]) => l > 0) }] }]}
        />
      )}
      <PageHeader title="Skills" description="Who can do what. Developers write it down, you confirm it." />
      <div className="space-y-6">
        <SearchInput value={query} onChange={setQuery} placeholder="Search a skill or a person" />
        <Card flush>
          {people.length ? (
            <ul className="divide-y divide-line">
              {people.map((p) => (
                <li key={p._id} className="grid gap-3 px-5 py-4 md:grid-cols-[14rem_1fr]">
                  <Person name={p.employeeName} detail={p.designation} />
                  {p.skills.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {p.skills.map((s) => {
                        const text = `${s.name}: ${labelOf(SKILL_LEVELS, levelOf(s)).toLowerCase()}`;
                        const waiting = s.level > 0 && s.confirmed === null;
                        return <li key={s._id}>{s.level > 0 && p.canConfirm ? <button type="button" disabled={busy} title={waiting ? 'Confirm this skill' : 'Change the confirmed level'} onClick={() => setConfirming({ ...s, person: p.employeeName })} className="rounded-md transition-opacity hover:opacity-80"><Badge tone={waiting ? 'warn' : LEVEL_TONES[levelOf(s)]}>{text}{waiting && ', to confirm'}</Badge></button> : <Badge tone={LEVEL_TONES[levelOf(s)]}>{text}</Badge>}</li>;
                      })}
                    </ul>
                  ) : <p className="text-ink-3">Nothing written down yet</p>}
                </li>
              ))}
            </ul>
          ) : <Empty title={words ? 'Nobody matches' : 'No developers yet'} />}
        </Card>
        {alone.length > 0 && <Card title="Only one person can do this" description="Pair them with somebody who wants to learn it"><ul className="space-y-2">{alone.map(([name, [who]]) => <li key={name} className="flex flex-wrap justify-between gap-x-4"><span className="font-medium">{name}</span><span className="text-ink-3">{who}</span></li>)}</ul></Card>}
      </div>
    </>
  );
}

export default function SkillsPanel() {
  const { data, failed, busy, load, run } = useRecords(skillsAPI.list);
  if (failed) return <LoadError what="the skills" onRetry={load} />;
  if (!data) return <PageLoading />;
  return data.manages ? <Team data={data} busy={busy} run={run} /> : <Mine data={data} busy={busy} run={run} />;
}
