'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Camera, GraduationCap, Heart, Trash2 } from 'lucide-react';
import { avatarsAPI } from '../../lib/api';
import { LEARNED, LOOKS, PARTS, RANKS, RULES, SUITS, achievements, rivalOf } from '../../lib/avatars';
import { craftOf, linesFor } from '../../lib/avatarStory';
import { useAuth } from '../../contexts/AuthContext';
import { specOf, takePictures } from '../../lib/avatarKit';
import { errorText, formatDay, formatMonth, plural } from '../../lib/people';
import { useRecords } from '../../hooks/useRecords';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, IconButton, LoadError, PageLoading, Segmented } from '../ui';
import FaceDialog from './FaceDialog';
import { Figure, Head } from './Figure';
import LiveAvatar from './LiveAvatar';
import MonthBar from './MonthBar';
import Rival from './Rival';
import Story from './Story';
import Tale from './Tale';
import Thanks from './Thanks';

const Bar = ({ value, most }) => <div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-[#E1E5E3]"><span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${most ? Math.min(100, (value / most) * 100) : 0}%` }} /></div>;

function Month({ me }) {
  const { month, cut, quest } = me;
  const next = cut[month.suit];
  return (
    <Card title={craftOf(me.craft).title} description={`${RANKS[me.rank].name}, level ${me.level}, ${plural(me.lifetime, 'point')} since the start`}>
      <p><span className="text-[28px] font-semibold leading-9 tracking-[-.02em]">{month.total}</span> <span className="ml-0.5 text-ink-3">of 100 points in {formatMonth(me.today.slice(0, 7)).split(' ')[0]}</span></p>
      <div className="mt-3"><MonthBar total={month.total} cut={cut} /></div>
      <p className="text-ink-2">{next ? `${next - month.total} more points open the ${SUITS[month.suit + 1].name} suit.` : 'You have the highest suit this month.'}{month.away > 0 && ` Your ${plural(month.away, 'day')} away cost you nothing.`}</p>
      <ul className="mt-5 space-y-3.5">
        {PARTS.map(([name, about], i) => month.most[i] > 0 && (
          <li key={name} title={about}>
            <div className="flex items-baseline justify-between gap-4"><span className="font-medium">{name}</span><span className="text-[13px] text-ink-3"><b className="text-[14px] text-ink">{month.points[i]}</b> of {month.most[i]}</span></div>
            <Bar value={month.points[i]} most={month.most[i]} />
          </li>
        ))}
      </ul>
      <div className="mt-5 rounded-lg bg-canvas px-4 py-3">
        <p className="font-medium">Goal of this week: {{ task: `finish ${quest.count} tasks`, lead: `get ${quest.count} answers from clients`, answer: `answer ${quest.count} requests within a day` }[quest.rule]}</p>
        <p className="text-[13px] text-ink-3">{quest.done >= quest.count ? `Reached, ${plural(quest.points, 'extra point')}` : `${quest.done} of ${quest.count} done, ${plural(quest.points, 'extra point')} when you reach it`}</p>
      </div>
    </Card>
  );
}

function Look({ me, busy, onChoose, onFace }) {
  return (
    <Card title="Your look" description="Your suit comes from your rank and your month, your tool from your designation. The person is up to you.">
      <div className="flex flex-wrap items-center gap-4">
        {me.own ? <Head picture={me.own.shots?.head} /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-brand-tint text-brand"><Camera size={24} strokeWidth={1.5} /></span>}
        <div className="min-w-0 flex-1 basis-40"><p className="font-medium">{me.own ? 'Your own face' : 'Put your own face on it'}</p><p className="text-[13px] text-ink-3">{me.own ? 'Change the hair or glasses at any time' : 'Made from a photo that stays on your device'}</p></div>
        <button type="button" onClick={onFace} className={me.own ? 'btn-secondary' : 'btn-primary'}>{me.own ? 'Edit' : 'Add your photo'}</button>
      </div>
      <h3 className="mb-3 mt-6 text-[13px] text-ink-2">Or choose a ready one</h3>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-4 2xl:grid-cols-8">
        {LOOKS.map(([id, name]) => {
          const on = !me.own && me.look === id;
          return <button key={id} type="button" disabled={busy} title={name} aria-label={name} aria-pressed={on} onClick={() => onChoose(id)} className={`rounded-xl transition ${on ? 'ring-2 ring-brand ring-offset-2' : 'hover:brightness-95'}`}><Head look={id} className="aspect-square w-full rounded-xl" /></button>;
        })}
      </div>
    </Card>
  );
}

const claimText = { waiting: ['To confirm', 'warn'], declined: ['Not confirmed', 'bad'] };

export default function MyAvatar() {
  const { data: me, failed, busy, load, run } = useRecords(avatarsAPI.me);
  const [dialog, setDialog] = useState('');
  const [people, setPeople] = useState([]);
  const [tried, setTried] = useState(null);
  const [line, setLine] = useState(0);
  const { user } = useAuth();
  const here = !!me;
  // The story opens by itself once.
  useEffect(() => {
    if (!here) return;
    try {
      if (localStorage.getItem('avatar-story')) return;
      localStorage.setItem('avatar-story', '1');
      setDialog('story');
    } catch { /* Without storage it opens from its button only. */ }
  }, [here]);
  const confirm = useConfirm();
  const face = me?.own?.face;
  const key = JSON.stringify(face || null).length + String(me?.own?.shots?.head?.slice(-40));
  const person = useMemo(() => (face ? specOf(face) : null), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // After a promotion, or with pictures from the first version, colleagues still see the old suit. Drawing it again is heavy, so its owner starts it.
  const [drawing, setDrawing] = useState(false);
  const redraw = async () => {
    setDrawing(true);
    try {
      await avatarsAPI.saveFace({ shots: await takePictures(person, me.rank) });
      toast.success('Your pictures are up to date');
      await load();
    } catch (err) {
      toast.error(errorText(err, 'The pictures could not be made. Please try again.'));
    }
    setDrawing(false);
  };

  if (failed && !me) return <LoadError what="your avatar" onRetry={load} />;
  if (!me) return <PageLoading />;
  const suit = tried ?? me.month.suit;
  const choose = async (look) => {
    if (me.own && !(await confirm({ title: 'Use a ready avatar?', body: 'The face you made from your photo is deleted. You can make it again from a photo.', action: 'Use this one' }))) return;
    run(() => avatarsAPI.setLook(look), 'This is your avatar now');
  };
  const thank = async () => {
    const list = (await avatarsAPI.team()).data.data.people;
    setPeople(list.filter((p) => !p.me && !me.thanked.includes(p._id)));
    setDialog('thanks');
  };
  const medals = achievements(me);
  const lines = linesFor(me, SUITS, rivalOf(me.today));
  const speak = () => setLine((n) => (n + 1) % lines.length);
  return (
    <div className="space-y-6">
      {dialog === 'face' && <FaceDialog me={me} onClose={() => setDialog('')} onSaved={load} />}
      {dialog === 'story' && <Story me={me} name={user?.name || ''} busy={busy} onChoose={choose} onPhoto={() => setDialog('face')} onClose={() => setDialog('')} />}
      {dialog === 'thanks' && <Thanks people={people} onClose={() => setDialog('')} onSent={load} />}
      {dialog === 'learned' && (
        <RecordForm
          title="I learned something"
          description="You get the points once your manager confirms it"
          initial={{ kind: 'skill', text: '' }}
          submitLabel="Send to my manager"
          onClose={() => setDialog('')}
          onSave={async (form) => {
            await avatarsAPI.learned(form);
            toast.success('Sent to your manager');
            load();
          }}
          sections={[{ fields: [
            { name: 'kind', label: 'What is it?', options: LEARNED, wide: true },
            { name: 'text', label: 'In a few words', type: 'textarea', rows: 3, required: true, minLength: 5, maxLength: 200, wide: true, placeholder: 'For example: finished the Next.js course' },
          ] }]}
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <button type="button" onClick={speak} title="Hear more" className="relative block w-full rounded-xl border border-line bg-surface px-5 py-4 text-left text-[16px] leading-6 transition-colors hover:border-line-2">
            <span key={line} aria-live="polite" className="block min-h-[48px] animate-fade">{lines[line % lines.length]}</span>
            <span aria-hidden="true" className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-line bg-surface" />
          </button>
          <LiveAvatar person={person} look={me.look} rank={me.rank} suit={suit} craft={me.craft} picture={me.own?.shots?.rank === me.rank ? me.own.shots.suits[suit] : null} kit={me.own?.shots?.kit} onSpeak={speak} />
          {person && (me.own.shots?.rank !== me.rank || me.own.shots?.kit !== 2) && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-info-tint px-4 py-3 text-info">
              <p className="min-w-0 flex-1 basis-56">Your colleagues still see an old picture of you, without your new look.</p>
              <button type="button" disabled={drawing} onClick={redraw} className="btn-secondary">{drawing ? 'Drawing, please wait…' : 'Update my pictures'}</button>
            </div>
          )}
          {!me.look && !me.own && <p className="rounded-lg bg-info-tint px-4 py-3 text-info">This is only a shadow so far. Choose your look and it comes to life.</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-[13px] text-ink-2">Try a suit</span>
            <div className="max-w-full overflow-x-auto [scrollbar-width:none]"><Segmented label="Try a suit" value={suit} onChange={setTried} items={SUITS.map((s, i) => [i, s.name])} /></div>
          </div>
          <div className="pt-2"><Look me={me} busy={busy} onChoose={choose} onFace={() => setDialog('face')} /></div>
        </div>
        <div className="space-y-6">
          <Month me={me} />
          <Rival today={me.today} goal={me.team} small />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDialog('learned')} className="btn-secondary"><GraduationCap size={17} strokeWidth={1.75} /> I learned something</button>
            <button type="button" disabled={!me.thanksLeft} onClick={() => thank().catch(() => toast.error('Could not load your colleagues. Please try again.'))} className="btn-secondary"><Heart size={17} strokeWidth={1.75} /> {me.thanksLeft ? `Thank a colleague (${me.thanksLeft} left)` : 'No thanks left this week'}</button>
            <button type="button" onClick={() => setDialog('story')} className="btn-quiet"><BookOpen size={17} strokeWidth={1.75} /> How it began</button>
          </div>
          <Tale me={me} />
          {me.claims.length > 0 && (
            <Card title="Sent to your manager" flush>
              <ul className="divide-y divide-line">
                {me.claims.map((c) => (
                  <li key={c._id} className="flex items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1 break-words font-medium">{c.text}</span>
                    <Badge tone={claimText[c.status][1]} dot>{claimText[c.status][0]}</Badge>
                    <IconButton icon={Trash2} label={c.status === 'waiting' ? 'Take it back' : 'Remove'} disabled={busy} onClick={() => run(() => avatarsAPI.takeBack(c._id), 'Removed')} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="What gave you points" description="This month, newest first" flush>
          {me.log.length ? (
            <ul className="divide-y divide-line">
              {me.log.map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0"><p className="break-words font-medium">{e.text || PARTS[e.part][0]}</p><p className="text-[13px] text-ink-3">{PARTS[e.part][0]}, {formatDay(e.day)}</p></div>
                  <span className="shrink-0 font-semibold text-brand">+{e.points}</span>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-ink-3">Nothing yet this month. {RULES.task} gives the first points.</p>}
        </Card>
        <Card title="Achievements" description={`${medals.filter((m) => m.have >= m.goal).length} of ${medals.length} reached`} flush>
          <ul className="divide-y divide-line">
            {medals.map((m) => (
              <li key={m.name} className="px-5 py-3">
                <div className="flex items-baseline justify-between gap-4"><span className="font-medium">{m.name}</span><span className="shrink-0 text-[13px] text-ink-3">{m.have >= m.goal ? <Badge tone="good" dot>Reached</Badge> : `${m.have} of ${m.goal}`}</span></div>
                <p className="text-[13px] text-ink-3">{m.about}</p>
                {m.have < m.goal && <Bar value={m.have} most={m.goal} />}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {me.past.length > 0 && (
        <Card title="Your finished months">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {me.past.map((m) => (
              <li key={m.month} className="text-center">
                <Figure look={me.look} craft={me.craft} picture={m.rank === me.own?.shots?.rank ? me.own.shots.suits[m.suit] : null} kit={me.own?.shots?.kit} {...(me.own && { woman: !!me.own.face.f })} rank={m.rank} suit={m.suit} className="rounded-xl bg-canvas p-2" />
                <p className="mt-2 font-medium">{formatMonth(m.month)}</p>
                <p className="text-[13px] text-ink-3">{SUITS[m.suit].name}, {plural(m.total, 'point')}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
