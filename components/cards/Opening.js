'use client';

import { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { RANKS, STAGES } from '../../lib/cards';
import { craftOf, inText, rivalOf } from '../../lib/cardStory';
import { useDialog } from '../useDialog';
import LiveCard from './LiveCard';
import MemberCard from './MemberCard';
import RivalCard from './RivalCard';
import { serif } from './Words';

const FACES = ['m1', 'f1', 's1', 'm2', 'f2', 'm3', 'f4', 'm5'];
const an = (word) => `${/^[AEIOU]/.test(word) ? 'an' : 'a'} ${word}`;

// How it all begins: a short story in which the reader's own designation has the main part.
export default function Opening({ me, busy, onChoose, onPhoto, onClose }) {
  const [step, setStep] = useState(0);
  const ref = useDialog(onClose);
  const craft = craftOf(me.craft);
  const rival = rivalOf(me.today);
  const mine = <LiveCard key="mine" person={me} turned={step === 1} className="!w-[min(290px,46vw)] md:!w-[290px]" />;
  const pages = [
    { title: `Welcome, ${me.name.split(' ')[0]}`, text: `Behind every login in this company stands somebody with a story. In yours you are ${inText(craft.title)}, and today it begins.`, show: mine },
    { title: `This is ${craft.tool}`, text: `It is the emblem of your work, and everybody with your job carries it. ${craft.power} Your position, ${RANKS[me.rank].name}, decides what you wear, and the small marks in the corner count its steps.`, show: mine },
    {
      title: 'Your real work makes the card grow', text: `Tasks, good reviews, new skills, helping others and coming on time give points, and every 100 points are a level. You begin as ${an(STAGES[0][0])}. At level 30 you are ${an(STAGES[6][0])}.`,
      show: <div className="fan relative h-[250px] w-[min(330px,80vw)] md:h-[330px] md:w-[360px]">{[0, 2, 4, 6].map((s, i) => <span key={s} className="absolute bottom-0 block w-[150px] md:w-[190px]" style={{ left: `${i * 18.5}%`, transform: `rotate(${(i - 1.5) * 7}deg) translateY(${[14, 0, 0, 14][i]}px)`, animationDelay: `${i * 0.16}s` }}><MemberCard person={me} stage={s} plain /></span>)}</div>,
    },
    { title: `Beware of ${inText(rival.name)}`, text: `${rival.about} Every week another rival visits the office. Nobody beats it alone: each task the team finishes takes some of its power.`, show: <RivalCard key="rival" rival={rival} className="animate-pop !w-[min(280px,46vw)] md:!w-[280px]" /> },
    me.art
      ? { title: 'Your story goes on', text: 'The points you earn this month open the tale of the month, one chapter after the other. Click your card when you want to see its back.', show: mine, last: true }
      : { title: 'Now, who are you?', text: 'Let the card draw your own face from a photo, or begin with one of these. You can change it at any time.', show: mine, last: true },
  ];
  const page = pages[step];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-3 animate-fade sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label="Your story" tabIndex={-1} className="relative flex max-h-full w-full max-w-[960px] flex-col overflow-y-auto rounded-2xl bg-surface shadow-float animate-rise focus:outline-none md:h-[580px] md:flex-row md:overflow-hidden">
        <button type="button" aria-label="Close" onClick={onClose} className="btn-icon absolute right-3 top-3 z-10 max-md:bg-surface"><X size={18} strokeWidth={1.75} /></button>
        <div className="flex shrink-0 items-center justify-center overflow-hidden bg-brand-dark py-4 md:w-[46%]">{page.show}</div>
        <div className="flex min-h-0 flex-1 flex-col p-6 md:p-10">
          <div key={step} className="min-h-0 flex-1 animate-rise md:flex md:flex-col md:overflow-y-auto" aria-live="polite"><div className="md:my-auto">
            <h2 className={`${serif.className} pr-8 text-[30px] leading-9 [text-wrap:balance] md:text-[36px] md:leading-[42px]`}>{page.title}</h2>
            <p className="mt-4 text-[16px] leading-7 text-ink-2">{page.text}</p>
            {page.last && !me.art && (
              <>
                <button type="button" onClick={onPhoto} className="btn-primary mt-5"><Camera size={17} strokeWidth={1.75} /> Use my own face</button>
                <div className="mt-4 grid max-w-[360px] grid-cols-4 gap-2">
                  {FACES.map((look, i) => <button key={look} type="button" disabled={busy} aria-label={`Ready face ${i + 1}`} onClick={() => onChoose(look)} className="rounded-lg transition-transform hover:-translate-y-0.5"><MemberCard person={{ ...me, art: { look } }} stage={1} plain /></button>)}
                </div>
              </>
            )}
          </div></div>
          <div className="mt-6 flex items-center justify-between gap-4">
            <span className="flex gap-1.5" role="img" aria-label={`Part ${step + 1} of ${pages.length}`}>{pages.map((p, i) => <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-6 bg-brand' : 'w-1.5 bg-line-2'}`} />)}</span>
            <div className="flex gap-2">
              {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="btn-secondary">Back</button>}
              {page.last ? <button type="button" onClick={onClose} className={me.art ? 'btn-primary' : 'btn-secondary'}>{me.art ? 'To my card' : 'Later'}</button> : <button type="button" data-autofocus onClick={() => setStep(step + 1)} className="btn-primary">Next</button>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
