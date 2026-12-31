'use client';

import { useEffect, useRef, useState } from 'react';
import { Hand, ScanFace } from 'lucide-react';
import { createSoldier } from '../../lib/soldierKit';
import { RANKS, SUITS } from '../../lib/soldiers';
import { Figure, glow } from './Figure';

// The soldier in 3D, over its picture. The picture stays wherever 3D does not work.
export default function LiveSoldier({ person, look, picture, rank, suit, close = false, tools = true, className = 'h-[440px] md:h-[560px]' }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const wanted = useRef(null);
  const [state, setState] = useState('loading');
  const [face, setFace] = useState(close);
  const known = person || look;
  wanted.current = { person: known, rank, suit };

  useEffect(() => {
    if (!known) return undefined;
    let gone = false;
    let timer;
    createSoldier(canvas.current, wanted.current).then((made) => {
      if (gone) return made.dispose();
      stage.current = made;
      // The picture stays until the 3D one is fully drawn, so there is never an empty stage.
      return made.set(wanted.current).then(() => { if (!gone) timer = setTimeout(() => setState('live'), 1000); });
    }).catch(() => !gone && setState('flat'));
    return () => {
      gone = true;
      clearTimeout(timer);
      stage.current?.dispose();
      stage.current = null;
      setState('loading');
    };
    // The canvas is made new for each stage, see its key below.
  }, [!known]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    stage.current?.set(wanted.current).catch(() => {});
  }, [known, rank, suit]);
  useEffect(() => {
    if (state !== 'live') return;
    stage.current.focus(face ? 1 : 0, false);
    stage.current.turnTo(face ? 0.55 : 0);
  }, [face, state]);

  const live = state === 'live';
  return (
    <div>
      <div role="img" aria-label={`${RANKS[rank].name} in the ${SUITS[suit].name} suit`} className={`soldier-stage relative overflow-hidden rounded-xl ${className}`} style={glow(suit)}>
        <div className="soldier-box">
          <Figure look={look} rank={rank} suit={suit} picture={picture} className={`h-full ${live ? 'invisible' : ''}`} />
          {known && <canvas ref={canvas} className={live ? '' : 'invisible'} aria-label="Soldier in 3D. Drag or use the arrow keys to turn, press Enter to salute." />}
        </div>
      </div>
      {tools && live && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={face} onClick={() => setFace(!face)} className="btn-secondary"><ScanFace size={17} strokeWidth={1.75} /> {face ? 'See all of it' : 'See the face'}</button>
          <button type="button" onClick={() => stage.current?.salute()} className="btn-secondary"><Hand size={17} strokeWidth={1.75} /> Salute</button>
          <span className="text-[13px] text-ink-3">Drag to turn</span>
        </div>
      )}
    </div>
  );
}
