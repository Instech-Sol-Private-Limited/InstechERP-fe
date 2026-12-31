'use client';

import { useEffect, useRef, useState } from 'react';
import { Box, PartyPopper, ScanFace } from 'lucide-react';
import { createAvatar } from '../../lib/avatarKit';
import { RANKS, SUITS } from '../../lib/avatars';
import { Figure, glow } from './Figure';

// The avatar's picture, and on request the same avatar in 3D over it. Drawing in 3D is heavy work for a computer,
// so it never starts by itself. The picture stays wherever 3D does not work.
export default function LiveAvatar({ person, look, picture, kit, rank, suit, craft = null, onSpeak, close = false, live3d = false, tools = true, className = 'h-[440px] md:h-[560px]' }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const wanted = useRef(null);
  const [state, setState] = useState('loading');
  const [face, setFace] = useState(close);
  const [asked, setAsked] = useState(live3d);
  const known = asked && (person || look);
  wanted.current = { person: person || look, rank, suit, craft };

  useEffect(() => {
    if (!known) return undefined;
    let gone = false;
    let timer;
    createAvatar(canvas.current, wanted.current).then((made) => {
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
  }, [known, rank, suit, craft]);
  useEffect(() => {
    if (state !== 'live') return;
    stage.current.focus(face ? 1 : 0, false);
    stage.current.turnTo(face ? 0.55 : 0);
  }, [face, state]);

  const live = state === 'live';
  return (
    <div>
      <div role="img" aria-label={`${RANKS[rank].name} in the ${SUITS[suit].name} suit`} className={`avatar-stage relative overflow-hidden rounded-xl ${className}`} style={glow(suit)}>
        <div className="avatar-box">
          <Figure look={look} rank={rank} suit={suit} craft={craft} picture={picture} kit={kit} {...(person && { woman: !!person.f })} className={`h-full ${live ? 'invisible' : ''}`} />
          {onSpeak && !live && <button type="button" aria-label="Hear what your avatar says" onClick={onSpeak} className="absolute inset-0 z-10 cursor-pointer rounded-xl" />}
          {known && <canvas ref={canvas} className={live ? '' : 'invisible'} aria-label="Your avatar in 3D. Drag or use the arrow keys to turn, press Enter to cheer." />}
        </div>
      </div>
      {tools && !live && (person || look) && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={known && state === 'loading'} onClick={() => { setState('loading'); setAsked(true); }} className="btn-secondary"><Box size={17} strokeWidth={1.75} /> {known && state === 'loading' ? 'Getting ready…' : 'See it in 3D'}</button>
          {known && state === 'flat' && <span role="status" className="text-[13px] text-ink-3">3D does not work in this browser.</span>}
        </div>
      )}
      {tools && live && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={face} onClick={() => setFace(!face)} className="btn-secondary"><ScanFace size={17} strokeWidth={1.75} /> {face ? 'See all of it' : 'See the face'}</button>
          <button type="button" onClick={() => { stage.current?.cheer(); onSpeak?.(); }} className="btn-secondary"><PartyPopper size={17} strokeWidth={1.75} /> Cheer</button>
          <button type="button" onClick={() => { setFace(false); setAsked(false); }} className="btn-quiet">Back to the picture</button>
          <span className="text-[13px] text-ink-3">Drag to turn</span>
        </div>
      )}
    </div>
  );
}
