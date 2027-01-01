'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Award, Camera, GraduationCap, Heart, RotateCw, Trash2 } from 'lucide-react';
import { cardsAPI } from '../../lib/api';
import { LEARNED, PARTS, RULES, STAGES, achievements, growth, stageOf } from '../../lib/cards';
import { levelSeen, sawLevel, sawStory, storySeen } from '../../lib/cardSeen';
import { craftOf } from '../../lib/cardStory';
import { formatDay, formatMonth, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { useAddParam } from '../../hooks/useTab';
import RecordForm from '../RecordForm';
import { Badge, Card, IconButton, LoadError, PageLoading } from '../ui';
import FaceDialog from './FaceDialog';
import LevelUp from './LevelUp';
import LiveCard from './LiveCard';
import MemberCard from './MemberCard';
import Opening from './Opening';
import { Bar, Parts } from './Points';
import Thanks from './Thanks';
import { serif } from './Words';

const claimText = { waiting: ['To confirm', 'warn'], declined: ['Not confirmed', 'bad'] };
const FEW = 5;
const More = ({ all, count, onClick }) => count > FEW && <div className="border-t border-line px-3 py-1.5"><button type="button" onClick={onClick} className="btn-quiet btn-sm">{all ? 'Show fewer' : `Show all ${count}`}</button></div>;

// A seal with a ring that closes as the achievement comes nearer.
function Medal({ name, about, have, goal, reached }) {
  const round = 2 * Math.PI * 25;
  return (
    <li className="flex items-center gap-4">
      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
        <svg viewBox="0 0 56 56" aria-hidden="true" className="absolute inset-0 -rotate-90">
          <circle cx="28" cy="28" r="25" fill={reached ? '#0F6B47' : 'none'} stroke="#E7EBE9" strokeWidth="4" />
          {have > 0 && <circle cx="28" cy="28" r="25" fill="none" stroke="#0F6B47" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(have / goal) * round} ${round}`} />}
        </svg>
        {reached ? <Award size={24} strokeWidth={1.75} className="relative text-white" aria-hidden="true" /> : <b className="relative text-[15px] font-semibold" aria-hidden="true">{have}</b>}
      </span>
      <div className="min-w-0"><p className="font-semibold">{name}</p><p className="text-[13px] text-ink-3">{about}</p><p className="sr-only">{reached ? 'Reached' : `${have} of ${goal}`}</p></div>
    </li>
  );
}

export default function MyCard() {
  const { data: me, failed, busy, load, run } = useRecords(cardsAPI.me);
  const [dialog, setDialog] = useState('');
  const [people, setPeople] = useState([]);
  const [all, setAll] = useState(false);
  const [preview, setPreview] = useState(null); // another stage, shown on the big card
  const [from, setFrom] = useState(0);
  useAddParam(() => setDialog('face')); // from the button on the home page
  const [id, level] = [me?._id, me?.level];
  useEffect(() => {
    if (!id) return;
    const before = levelSeen(id);
    sawLevel(id, level);
    if (!storySeen(id)) setDialog((now) => now || 'story');
    else if (before && level > before) { setFrom(before); setDialog((now) => now || 'level'); }
  }, [id, level]);
  if (failed && !me) return <LoadError what="your card" onRetry={load} />;
  if (!me) return <PageLoading />;
  const { month, quest } = me;
  const stage = stageOf(me.level);
  const { into, missing, next } = growth(me);
  const thank = async () => {
    const list = (await cardsAPI.team()).data.data.people;
    setPeople(list.filter((p) => !p.me && !me.thanked.includes(p._id)));
    setDialog('thanks');
  };
  // What is nearest comes first, what is reached last.
  const medals = achievements(me).map((m) => ({ ...m, reached: m.have >= m.goal })).sort((a, b) => a.reached - b.reached || b.have / b.goal - a.have / a.goal);
  const shown = preview ?? stage;
  const craft = craftOf(me.craft);
  const closeStory = () => { sawStory(me._id); setDialog(''); };
  const chooseFace = (look) => run(() => cardsAPI.saveArt({ look }), 'Your card is ready');
  return (
    <div className="space-y-6">
      {dialog === 'story' && <Opening me={me} busy={busy} onChoose={chooseFace} onPhoto={() => { sawStory(me._id); setDialog('face'); }} onClose={closeStory} />}
      {dialog === 'level' && <LevelUp me={me} from={from} onClose={() => setDialog('')} />}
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
      <section className="card grid overflow-hidden lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center bg-brand-dark px-6 pb-5 pt-6">
          <LiveCard key={shown} person={preview === null ? me : { ...me, level: Math.max(STAGES[shown][1], shown === stage ? me.level : 0) }} stage={shown} className="max-w-[320px] animate-pop" />
          <p className="mt-3 flex min-h-[32px] items-center gap-2 text-[13px] text-white/80">
            {preview !== null && preview !== stage ? <>This is you from level {STAGES[preview][1]} <button type="button" onClick={() => setPreview(null)} className="rounded-md bg-white/15 px-2.5 py-1 font-semibold text-white hover:bg-white/25">Back to today</button></> : <><RotateCw size={14} strokeWidth={1.75} aria-hidden="true" /> Click the card to turn it over</>}
          </p>
        </div>
        <div className="flex flex-col justify-between gap-8 p-5 sm:p-8">
          <div>
            <h2 className={`${serif.className} text-[32px] leading-10 sm:text-[40px] sm:leading-[48px]`}>{craft.title}</h2>
            <div className="mb-3 mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p className="text-[17px] font-semibold">{STAGES[stage][0]}, level {me.level}</p>
              <p className="text-ink-2">{plural(missing, 'point')} to level {me.level + 1}</p>
            </div>
            <Bar value={into} most={100} />
            <p className="mt-2.5 text-[13px] text-ink-3">{next ? `Your card changes again at level ${next.level}.` : 'Your card has reached its highest stage.'}</p>
          </div>
          <div>
            <p className="mb-4"><b className="text-[24px] font-semibold leading-8">{month.total}</b> <span className="ml-1 text-ink-2">of 100 points in {formatMonth(me.today.slice(0, 7)).split(' ')[0]}</span></p>
            <Parts points={month.points} most={month.most} className="grid grid-cols-2 gap-x-6 gap-y-5 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none" />
            {month.away > 0 && <p className="mt-4 text-[13px] text-ink-3">Your {plural(month.away, 'day')} away cost you nothing.</p>}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-5">
            <button type="button" onClick={() => setDialog('face')} className={me.art ? 'btn-secondary' : 'btn-primary'}><Camera size={17} strokeWidth={1.75} /> {me.art ? 'Change my face' : 'Add my face'}</button>
            <button type="button" onClick={() => setDialog('learned')} className="btn-secondary"><GraduationCap size={17} strokeWidth={1.75} /> I learned something</button>
            <button type="button" disabled={!me.thanksLeft} onClick={() => thank().catch(() => toast.error('Could not load your colleagues. Please try again.'))} className="btn-secondary"><Heart size={17} strokeWidth={1.75} /> {me.thanksLeft ? `Thank a colleague (${me.thanksLeft} left)` : 'No thanks left this week'}</button>
          </div>
        </div>
      </section>
      <Card title="How your card grows" description="Choose a stage to try it on. A card never goes back.">
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 lg:grid-cols-7">
          {STAGES.map(([name, from1], i) => (
            <li key={name}>
              <button type="button" aria-pressed={i === shown} onClick={() => { setPreview(i === stage ? null : i); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={`block w-full rounded-xl px-1 pb-2.5 text-center transition-colors ${i === shown ? 'bg-brand-tint' : 'hover:bg-canvas'}`}>
                <MemberCard person={{ ...me, level: from1 }} stage={i} plain tilt />
                <span className="mt-1 block font-semibold">{name}</span>
                <span className={`block text-[13px] ${i === stage ? 'font-semibold text-brand' : 'text-ink-3'}`}>{i === stage ? 'You are here' : `Level ${from1}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card title="Your goal of this week">
            <div className="flex items-baseline justify-between gap-4"><p className="font-semibold">{{ task: `Finish ${quest.count} tasks`, lead: `Get ${quest.count} answers from clients`, answer: `Answer ${quest.count} requests within a day` }[quest.rule]}</p><p className="shrink-0 text-[13px] text-ink-3">{quest.done} of {quest.count}</p></div>
            <div className="mb-2.5 mt-2.5 flex gap-1.5" aria-hidden="true">{Array.from({ length: quest.count }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < quest.done ? 'animate-grow bg-brand' : 'bg-[#E7EBE9]'}`} style={{ animationDelay: `${i * 0.12}s`, transformOrigin: 'left' }} />)}</div>
            <p className="text-[13px] text-ink-3">{quest.done >= quest.count ? `Reached, ${plural(quest.points, 'extra point')}` : `For ${plural(quest.points, 'extra point')}`}</p>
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
        </div>
        <Card title="What gave you points" description="This month, newest first" flush>
          {me.log.length ? (
            <ul className="divide-y divide-line">
              {(all ? me.log : me.log.slice(0, FEW)).map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0"><p className="break-words font-medium">{e.text || PARTS[e.part][0]}</p><p className="text-[13px] text-ink-3">{PARTS[e.part][0]}, {formatDay(e.day)}</p></div>
                  <span className="shrink-0 font-semibold text-brand">+{e.points}</span>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-ink-3">Nothing yet this month. {RULES.task} gives the first points.</p>}
          <More all={all} count={me.log.length} onClick={() => setAll(!all)} />
        </Card>
      </div>
      <Card title="Achievements" description={`${medals.filter((m) => m.reached).length} of ${medals.length} reached`}>
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">{medals.map((m) => <Medal key={m.name} {...m} />)}</ul>
      </Card>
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
