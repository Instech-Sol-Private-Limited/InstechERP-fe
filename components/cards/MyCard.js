'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, GraduationCap, Heart, Trash2 } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { LEARNED, PARTS, RULES, STAGES, achievements, growth, stageOf } from '../../lib/cards';
import { formatDay, formatMonth, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import RecordForm from '../RecordForm';
import { Badge, Card, IconButton, LoadError, PageLoading } from '../ui';
import FaceDialog from './FaceDialog';
import MemberCard from './MemberCard';
import { Bar, Parts } from './Points';
import Thanks from './Thanks';

const claimText = { waiting: ['To confirm', 'warn'], declined: ['Not confirmed', 'bad'] };
const FEW = 5;
const More = ({ all, count, onClick }) => count > FEW && <div className="border-t border-line px-3 py-1.5"><button type="button" onClick={onClick} className="btn-quiet btn-sm">{all ? 'Show fewer' : `Show all ${count}`}</button></div>;

function Goal({ title, text, done, count, reward }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-4"><p className="font-medium">{title}</p><p className="shrink-0 text-[13px] text-ink-3">{done} of {count}</p></div>
      <p className="mb-2.5 text-[13px] text-ink-3">{text}, {done >= count ? `reached: ${plural(reward, 'extra point')}` : `for ${plural(reward, 'extra point')}`}</p>
      <Bar value={done} most={count} />
    </li>
  );
}

export default function MyCard() {
  const { data: me, failed, busy, load, run } = useRecords(cardsAPI.me);
  const [dialog, setDialog] = useState('');
  const [people, setPeople] = useState([]);
  const [all, setAll] = useState({});
  useAddParam(() => setDialog('face')); // from the button on the home page
  if (failed && !me) return <LoadError what="your card" onRetry={load} />;
  if (!me) return <PageLoading />;
  const { month, quest, team } = me;
  const stage = stageOf(me.level);
  const { into, missing, next } = growth(me);
  const thank = async () => {
    const list = (await cardsAPI.team()).data.data.people;
    setPeople(list.filter((p) => !p.me && !me.thanked.includes(p._id)));
    setDialog('thanks');
  };
  // What is nearest comes first, what is reached last.
  const medals = achievements(me).map((m) => ({ ...m, reached: m.have >= m.goal })).sort((a, b) => a.reached - b.reached || b.have / b.goal - a.have / a.goal);
  const toggle = (key) => setAll((now) => ({ ...now, [key]: !now[key] }));
  const some = (key, list) => (all[key] ? list : list.slice(0, FEW));
  return (
    <div className="space-y-6">
      {dialog === 'face' && <FaceDialog me={me} onClose={() => setDialog('')} onSaved={load} />}
      {dialog === 'thanks' && <Thanks people={people} onClose={() => setDialog('')} onSent={load} />}
      {dialog === 'learned' && (
        <RecordForm
          title="I learned something"
          description="You get the points once your manager confirms it"
          initial={{ kind: 'skill', text: '' }}
          submitLabel="Send to my manager"
          onClose={() => setDialog('')}
          onSave={async (form) => {
            await cardsAPI.learned(form);
            toast.success('Sent to your manager');
            load();
          }}
          sections={[{ fields: [
            { name: 'kind', label: 'What is it?', options: LEARNED, wide: true },
            { name: 'text', label: 'In a few words', type: 'textarea', rows: 3, required: true, minLength: 5, maxLength: 200, wide: true, placeholder: 'For example: finished the Next.js course' },
          ] }]}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[340px]"><MemberCard person={me} /></div>
        <section className="card flex flex-col justify-center gap-8 p-5 sm:p-7">
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="text-[28px] font-semibold leading-9 tracking-[-.02em]">{STAGES[stage][0]}, level {me.level}</h2>
              <p className="text-ink-2">{plural(missing, 'point')} to level {me.level + 1}</p>
            </div>
            <Bar value={into} most={100} />
            <p className="mt-2.5 text-[13px] text-ink-3">{next ? `At level ${next.level} your card becomes ${/^[AEIOU]/.test(next.name) ? 'an' : 'a'} ${next.name}.` : 'Your card has reached its highest stage.'}</p>
          </div>
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p><b className="text-[20px] font-semibold leading-7">{month.total}</b> <span className="ml-1 text-ink-3">of 100 points in {formatMonth(me.today.slice(0, 7)).split(' ')[0]}</span></p>
            </div>
            <Bar value={month.total} most={100} />
          </div>
          <Parts points={month.points} most={month.most} className="grid grid-cols-2 gap-x-6 gap-y-5 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none" />
          {month.away > 0 && <p className="text-[13px] text-ink-3">Your {plural(month.away, 'day')} away cost you nothing.</p>}
        </section>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setDialog('face')} className={me.art ? 'btn-secondary' : 'btn-primary'}><Camera size={17} strokeWidth={1.75} /> {me.art ? 'Change my face' : 'Add my face'}</button>
        <button type="button" onClick={() => setDialog('learned')} className="btn-secondary"><GraduationCap size={17} strokeWidth={1.75} /> I learned something</button>
        <button type="button" disabled={!me.thanksLeft} onClick={() => thank().catch(() => toast.error('Could not load your colleagues. Please try again.'))} className="btn-secondary"><Heart size={17} strokeWidth={1.75} /> {me.thanksLeft ? `Thank a colleague (${me.thanksLeft} left)` : 'No thanks left this week'}</button>
      </div>
      <Card title="How your card grows" description="It changes with your level and never goes back">
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 lg:grid-cols-7">
          {STAGES.map(([name, level], i) => (
            <li key={name} className="text-center">
              <MemberCard person={me} stage={i} plain />
              <p className="mt-1 font-semibold">{name}</p>
              <p className={`text-[13px] ${i === stage ? 'font-semibold text-brand' : 'text-ink-3'}`}>{i === stage ? 'You are here' : `Level ${level}`}</p>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card title="Goals of this week">
            <ul className="space-y-6">
              <Goal title="Yours" text={{ task: `Finish ${quest.count} tasks`, lead: `Get ${quest.count} answers from clients`, answer: `Answer ${quest.count} requests within a day` }[quest.rule]} done={quest.done} count={quest.count} reward={quest.points} />
              <Goal title="The whole team" text={`Finish ${team.count} tasks together`} done={team.done} count={team.count} reward={team.points} />
            </ul>
          </Card>
          {me.claims.length > 0 && (
            <Card title="Sent to your manager" flush>
              <ul className="divide-y divide-line">
                {me.claims.map((c) => (
                  <li key={c._id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1 break-words font-medium">{c.text}</span>
                    <Badge tone={claimText[c.status][1]} dot>{claimText[c.status][0]}</Badge>
                    <IconButton icon={Trash2} label={c.status === 'waiting' ? 'Take it back' : 'Remove'} disabled={busy} onClick={() => run(() => cardsAPI.takeBack(c._id), 'Removed')} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="What gave you points" description="This month, newest first" flush>
            {me.log.length ? (
              <ul className="divide-y divide-line">
                {some('log', me.log).map((e, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0"><p className="break-words font-medium">{e.text || PARTS[e.part][0]}</p><p className="text-[13px] text-ink-3">{PARTS[e.part][0]}, {formatDay(e.day)}</p></div>
                    <span className="shrink-0 font-semibold text-brand">+{e.points}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="p-5 text-ink-3">Nothing yet this month. {RULES.task} gives the first points.</p>}
            <More all={all.log} count={me.log.length} onClick={() => toggle('log')} />
          </Card>
        </div>
        <Card title="Achievements" description={`${medals.filter((m) => m.reached).length} of ${medals.length} reached`} flush>
          <ul className="divide-y divide-line">
            {some('medals', medals).map((m) => (
              <li key={m.name} className="px-5 py-3.5">
                <div className="flex items-baseline justify-between gap-4"><span className="font-medium">{m.name}</span><span className="shrink-0 text-[13px] text-ink-3">{m.reached ? <Badge tone="good" dot>Reached</Badge> : `${m.have} of ${m.goal}`}</span></div>
                <p className="text-[13px] text-ink-3">{m.about}</p>
                {!m.reached && <div className="mt-2"><Bar value={m.have} most={m.goal} /></div>}
              </li>
            ))}
          </ul>
          <More all={all.medals} count={medals.length} onClick={() => toggle('medals')} />
        </Card>
      </div>
      {me.past.length > 0 && (
        <Card title="Your finished months" description={`${plural(me.lifetime, 'point')} since the start`}>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {[...me.past].reverse().map((m) => (
              <li key={m.month}>
                <p className="text-[13px] text-ink-3">{formatMonth(m.month)}</p>
                <p className="mb-2"><b className="text-[17px] font-semibold">{m.total}</b> <span className="ml-0.5 text-[13px] text-ink-3">{m.total === 1 ? 'point' : 'points'}</span></p>
                <Bar value={m.total} most={100} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
