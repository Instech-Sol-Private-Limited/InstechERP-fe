'use client';

import { useEffect, useState } from 'react';
import { STAGES, growth, stageOf } from '../../lib/cards';
import { useDialog } from '../useDialog';
import MemberCard from './MemberCard';
import { serif } from './Words';

// Shown once for every new level: the card turns over and comes back as the new one.
export default function LevelUp({ me, from, onClose }) {
  const ref = useDialog(onClose);
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTurned(true), 1100);
    return () => clearTimeout(timer);
  }, []);
  const [before, now] = [stageOf(from), stageOf(me.level)];
  const { next } = growth(me);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-brand-dark/95 p-4 animate-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <span aria-hidden="true" className={`pointer-events-none absolute left-1/2 top-[40%] transition-opacity duration-700 ${turned ? 'opacity-100' : 'opacity-0'}`} style={{ containerType: 'normal' }}><span className="absolute block h-[1800px] w-[1800px] -translate-x-1/2 -translate-y-1/2"><span className="block h-full w-full" style={{ animation: 'turn 90s linear infinite', background: 'repeating-conic-gradient(rgba(111,227,177,.13) 0 6deg, transparent 6deg 15deg)', maskImage: 'radial-gradient(circle, #000 10%, transparent 48%)', WebkitMaskImage: 'radial-gradient(circle, #000 10%, transparent 48%)' }} /></span></span>
      <section ref={ref} role="dialog" aria-modal="true" aria-label={`Level ${me.level} reached`} tabIndex={-1} className="relative w-full max-w-[420px] text-center text-white focus:outline-none">
        <div className="mx-auto w-[min(290px,60vw)]" style={{ perspective: '1100px' }}>
          <div className={`turner ${turned ? 'turned' : ''}`}>
            <div><MemberCard person={{ ...me, level: from }} /></div>
            <div className="back"><MemberCard person={me} /></div>
          </div>
        </div>
        <div className={`transition duration-500 ${turned ? 'translate-y-0 opacity-100 delay-500' : 'translate-y-3 opacity-0'}`}>
          <h2 className={`${serif.className} mt-5 text-[40px] leading-[46px] !text-white`}>Level {me.level}</h2>
          <p className="mx-auto mt-2 max-w-[340px] text-[16px] leading-7 text-white/85">{now > before ? `Your card is now ${/^[AEIOU]/.test(STAGES[now][0]) ? 'an' : 'a'} ${STAGES[now][0]}. New on it: ${STAGES[now][2][0].toLowerCase()}${STAGES[now][2].slice(1)}.` : next ? `${next.level - me.level === 1 ? 'One more level' : `${next.level - me.level} more levels`}, and your card changes again.` : 'There is no higher card than yours.'}</p>
          <button type="button" data-autofocus onClick={onClose} className="btn-secondary mt-6 !border-transparent text-brand">To my card</button>
        </div>
      </section>
    </div>
  );
}
