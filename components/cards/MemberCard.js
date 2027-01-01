'use client';

import { useEffect, useRef, useState } from 'react';
import { stageOf } from '../../lib/cards';
import { cardPicture } from '../../lib/portrait';
import { useSeen } from '../../hooks/useSeen';
import { useTilt } from '../../hooks/useTilt';
import Words from './Words';

// Draws pictures once they are near the screen: [urls, failed]. `looks` are what cardPicture takes.
export function usePictureOf(looks, { ready = true, keep = true } = {}) {
  const key = JSON.stringify(looks);
  const [state, setState] = useState({});
  useEffect(() => {
    if (!ready) return undefined;
    let here = true;
    Promise.all(JSON.parse(key).map((look) => cardPicture(look, { keep }))).then((urls) => here && setState({ urls })).catch(() => here && setState({ failed: true }));
    return () => { here = false; };
  }, [key, ready, keep]);
  return [state.urls, state.failed];
}

const Blank = ({ still }) => <span aria-hidden="true" className={`absolute inset-x-[5.3%] bottom-[2.4%] top-[6.2%] rounded-[4%] border border-line-2 bg-[#F2EFE9] ${still ? '' : 'animate-pulse'}`} />;
// A flat picture of a card that leans towards the pointer.
export function Picture({ look, keep, tilt, alt = '', className = '', children }) {
  const [ref, handlers] = useTilt();
  const near = useSeen(ref, true);
  const [urls, failed] = usePictureOf([look], { ready: near, keep });
  return (
    <span ref={ref} {...(tilt && handlers)} className={`tilt relative block w-full text-center ${className}`}>
      <span className="tilt-in aspect-[5/7] w-full" style={{ containerType: 'inline-size' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {urls ? <img src={urls[0]} alt={alt} draggable={false} className="absolute inset-0 h-full w-full animate-fade" /> : <Blank still={failed} />}
        {(urls || failed) && children}
        {tilt && <span className="glare" />}
      </span>
    </span>
  );
}

// One person's card. The designation decides colour, emblem and landscape, the rank the clothes and marks, the level the stage.
// `stage` shows another stage than the one reached. `plain` leaves out the words.
export default function MemberCard({ person, stage, plain, trying, tilt, className }) {
  const now = stage ?? stageOf(person.level);
  const { craft, rank, art } = person;
  return (
    <Picture look={{ craft, rank, stage: now + 1, art: art || null }} keep={!trying} tilt={tilt} className={className}>
      {!plain && <Words person={person} stage={now} />}
    </Picture>
  );
}
