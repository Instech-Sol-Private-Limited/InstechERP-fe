'use client';

import { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { LOOKS, RANKS, SUITS, rivalOf, rivalPicture } from '../../lib/avatars';
import { craftOf } from '../../lib/avatarStory';
import { useDialog } from '../useDialog';
import { Figure, Head, glow } from './Figure';

// How it all begins: a short story in which the reader's own designation has the main part.
export default function Story({ me, name, busy, onChoose, onPhoto, onClose }) {
  const [step, setStep] = useState(0);
  const ref = useDialog(onClose);
  const craft = craftOf(me.craft);
  const rival = rivalOf(me.today);
  const chosen = me.look || me.own;
  const own = (suit) => ({ look: me.look, craft: me.craft, rank: me.rank, suit, picture: me.own?.shots?.rank === me.rank ? me.own.shots.suits[suit] : null, kit: me.own?.shots?.kit, ...(me.own && { woman: !!me.own.face.f }) });
  const pages = [
    { title: `Welcome, ${name.split(' ')[0]}`, text: `Behind every login in this company stands somebody with a story. In yours you are ${craft.title.replace(/^The /, 'the ')}, and today it begins.`, suit: 0 },
    { title: `This is ${craft.tool}`, text: `Nobody else's job needs this tool, so it came to you. ${craft.power} You carry it as ${/^[AEIOU]/.test(RANKS[me.rank].name) ? 'an' : 'a'} ${RANKS[me.rank].name}, and it grows with every promotion.`, suit: 1 },
    { title: 'Your real work makes you stronger', text: `Tasks, good reviews, new skills, helping others and coming on time give points. They open a new suit: ${SUITS.slice(1).map((s) => s.name).join(', ').replace(/, (\w+)$/, ' and $1')}. On the 1st of each month everybody starts again.`, suit: 4 },
    { title: `Beware of ${rival.name.replace(/^The /, 'the ')}`, text: `${rival.about} Every week another rival visits the office. Nobody beats it alone: each task the team finishes takes some of its power.`, rival: true },
    { title: chosen ? 'Your story goes on' : 'Now, who are you?', text: chosen ? 'Each suit you reach this month opens one more part of the tale. Click your avatar when you want to hear what it thinks.' : 'Choose a look, or let your avatar have your own face. You can change it at any time.', suit: me.month.suit, last: true },
  ];
  const page = pages[step];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 animate-fade sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label="Your story" tabIndex={-1} className="relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-surface shadow-float animate-rise focus:outline-none md:h-[560px] md:flex-row">
        <button type="button" aria-label="Close" onClick={onClose} className="btn-icon absolute right-3 top-3 z-10 max-md:bg-surface"><X size={18} strokeWidth={1.75} /></button>
        <div className="relative h-56 shrink-0 md:h-auto md:w-[44%]" style={page.rival ? { background: 'radial-gradient(60% 52% at 50% 46%, #1c6b4c, #0B3D2B)' } : glow(page.suit)}>
          {page.rival
            // eslint-disable-next-line @next/next/no-img-element
            ? <img key="rival" src={rivalPicture(rival.id)} alt="" className="absolute inset-0 m-auto h-[88%] max-w-[88%] object-contain animate-rise" />
            : <Figure key={page.suit} {...own(page.suit)} className="absolute inset-x-0 bottom-0 h-full animate-rise md:h-[92%]" />}
        </div>
        <div className="flex min-h-0 flex-1 flex-col p-6 md:p-10">
          <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
            <h2 className="pr-8 text-2xl font-semibold leading-8 [text-wrap:balance] md:mt-8">{page.title}</h2>
            <p className="mt-3 text-[16px] leading-7 text-ink-2">{page.text}</p>
            {page.last && !chosen && (
              <>
                <div className="mt-5 grid grid-cols-4 gap-2 p-1 md:max-w-[340px]">
                  {LOOKS.map(([id, label]) => <button key={id} type="button" disabled={busy} title={label} aria-label={label} onClick={() => onChoose(id)} className="rounded-xl transition hover:brightness-95"><Head look={id} className="aspect-square w-full rounded-xl" /></button>)}
                </div>
                <button type="button" onClick={onPhoto} className="btn-secondary mt-3"><Camera size={17} strokeWidth={1.75} /> Use my own face</button>
              </>
            )}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4">
            <span className="text-[13px] text-ink-3">{step + 1} of {pages.length}</span>
            <div className="flex gap-2">
              {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="btn-secondary">Back</button>}
              {page.last ? chosen && <button type="button" onClick={onClose} className="btn-primary">Let&apos;s go</button> : <button type="button" data-autofocus onClick={() => setStep(step + 1)} className="btn-primary">Next</button>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
