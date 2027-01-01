'use client';

import { useEffect, useState } from 'react';
import localFont from 'next/font/local';
import { stageOf } from '../../lib/cards';
import { cardPicture } from '../../lib/portrait';

const title = localFont({ src: '../../app/fonts/gloock.woff2', weight: '400', display: 'swap', preload: false });
// The words on the paper of each stage: [name, job, level].
const INK = [['#15171B', '#5C574D', '#15171B'], ['#15171B', '#454950', '#15171B'], ['#15171B', '#2E3238', '#15171B'], ['#FFF', '#FFF', '#FFF'], ['#FFF', '#E8CB85', '#E8CB85'], ['#FFF', '#FFF', '#15171B'], ['#FFF', '#E8CB85', '#E8CB85']];
// Sizes are parts of the card's width, so that the words grow and shrink with it.
const wide = (n) => `${n}cqw`;
const fit = (text, size, room) => Math.min(size, room / Math.max(1, text.length * 0.5));

// One person's card. The designation decides colour, emblem and landscape, the rank the clothes, the level the stage.
// `stage` shows another stage than the one reached. `plain` leaves out the words.
export default function MemberCard({ person, stage, plain, trying, className = '' }) {
  const now = stage ?? stageOf(person.level);
  const { craft, rank, art } = person;
  const key = JSON.stringify([craft, rank, now, art || 0]);
  const [picture, setPicture] = useState({});
  useEffect(() => {
    let here = true;
    const [c, r, s, a] = JSON.parse(key);
    cardPicture({ craft: c, rank: r, stage: s + 1, art: a || null }, { keep: !trying }).then((url) => here && setPicture({ url })).catch(() => here && setPicture({ failed: true }));
    return () => { here = false; };
  }, [key, trying]);
  const name = String(person.name || '').trim();
  const job = person.job || person.department || '';
  const [first, second, third] = picture.failed ? INK[0] : INK[now];
  return (
    <span className={`relative block aspect-[5/7] w-full text-center ${className}`} style={{ containerType: 'inline-size' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture.url ? <img src={picture.url} alt="" className="absolute inset-0 h-full w-full animate-fade" /> : <span aria-hidden="true" className={`absolute inset-x-[5.3%] bottom-[2.4%] top-[6.2%] rounded-[4%] border border-line-2 bg-[#F2EFE9] ${picture.failed ? '' : 'animate-pulse'}`} />}
      {!plain && (picture.url || picture.failed) && (
        <>
          <span className={`${title.className} absolute left-[9.5%] top-[8.4%] w-[11%] leading-none`} style={{ fontSize: wide(6.4), color: third }}><span className="sr-only">Level </span>{person.level}</span>
          <span className={`absolute inset-x-[9%] flex flex-col items-center justify-center ${now > 3 ? 'bottom-[5.8%] h-[11%]' : 'bottom-[4.6%] h-[11.6%]'}`}>
            <span className={`${title.className} block max-w-full truncate leading-[1.15]`} style={{ fontSize: wide(fit(name, 7.6, now > 4 ? 62 : 78)), color: first }}>{name}</span>
            <span className="block max-w-full truncate font-semibold leading-[1.3]" style={{ fontSize: wide(fit(job, 4.1, now > 4 ? 62 : 78)), color: second }}>{job}</span>
          </span>
        </>
      )}
    </span>
  );
}
