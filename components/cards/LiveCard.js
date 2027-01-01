'use client';

import { useState } from 'react';
import { stageOf } from '../../lib/cards';
import { craftOf } from '../../lib/cardStory';
import { craftOf as coloursOf } from '../../lib/portrait/crafts';
import { useSeen } from '../../hooks/useSeen';
import { useTilt } from '../../hooks/useTilt';
import { usePictureOf } from './MemberCard';
import Words, { serif, wide } from './Words';

// The rays that turn, by stage: middle and size of the sun, how many, how wide, and their colour. The same numbers as in card.js.
const RAYS = { 3: [488, 330, 98, 40, 0.18, 'light'], 5: [360, 430, 150, 36, 0.5, 'pale'], 6: [360, 430, 230, 32, 0.3, 'light'], 7: [360, 370, 320, 48, 0.14, 'main'] };
function Rays({ craft, rank, stage }) {
  if (!RAYS[stage]) return null;
  const [x, y, r, count, width, colour] = RAYS[stage];
  const step = 360 / count;
  const hole = `radial-gradient(circle, transparent ${(r / 7.2).toFixed(2)}cqw, #000 ${(r / 7.2 + 0.15).toFixed(2)}cqw)`;
  return <span className="absolute" style={{ left: `${x / 7.2}%`, top: `${y / 10.08}%`, width: '100%' }}><span className="absolute -left-[160%] -top-[160cqw] block w-full"><span className="live-rays" style={{ background: `repeating-conic-gradient(${coloursOf(craft, rank).c[colour]} 0 ${step * width}deg, transparent ${step * width}deg ${step}deg)`, maskImage: hole, WebkitMaskImage: hole }} /></span></span>;
}
const SPARKS = [[24, 62, 0], [70, 54, 1.4], [38, 40, 2.8], [80, 70, 4.1], [18, 44, 5.2], [60, 34, 6]];

// Sky, rays and land, seen through the window of a card or as a picture of their own.
export function View({ craft, rank, stage, sky, land }) {
  const gold = stage > 3;
  return (
    <>
      <img src={sky} alt="" draggable={false} className="live-layer" style={{ '--deep': -2.2, '--high': -1.4, '--big': 1.07 }} />
      <span className="live-layer" style={{ '--deep': -2.2, '--high': -1.4, '--big': 1.07 }}><Rays craft={craft} rank={rank} stage={stage} /></span>
      <img src={land} alt="" draggable={false} className="live-layer" style={{ '--deep': -1, '--high': -0.6, '--big': 1.04 }} />
      {stage > 1 && SPARKS.map(([left, top, wait]) => <span key={left} className="live-spark" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${wait}s`, background: gold ? '#E8CB85' : '#FFF' }} />)}
    </>
  );
}

function Back({ person, stage, url, line }) {
  const craft = craftOf(person.craft);
  const gold = stage > 3 ? '#E8CB85' : '#FFF';
  return (
    <span className="back text-white" aria-hidden="true">
      <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      <span className="absolute inset-x-[12%] bottom-[7%] top-[43%] flex flex-col items-center justify-between">
        <span className="block">
          <span className={`${serif.className} block leading-[1.1]`} style={{ fontSize: wide(8), color: gold }}>{craft.title}</span>
          <span className="mt-[2.5cqw] block font-semibold leading-[1.45]" style={{ fontSize: wide(4.3) }}>Carries {craft.tool}. {craft.power}</span>
        </span>
        <span className={`${serif.className} block leading-[1.35]`} style={{ fontSize: wide(5.1), color: gold }}>&ldquo;{craft.says[line % craft.says.length]}&rdquo;</span>
      </span>
    </span>
  );
}

// A card in layers that moves by itself, leans towards the pointer and turns over when it is clicked.
// `turned` lets the page decide which side is up.
export default function LiveCard({ person, stage, turned, className = '' }) {
  const now = stage ?? stageOf(person.level);
  const { craft, rank, art } = person;
  const [ref, handlers] = useTilt();
  const seen = useSeen(ref);
  const [turns, setTurns] = useState(0);
  const [urls, failed] = usePictureOf(['sky', 'land', 'frame', 'person', 'top', 'back'].map((part) => ({ craft, rank, stage: now + 1, art: art || null, part })));
  const over = turned ?? turns % 2 === 1;
  const [sky, land, frame, body, top, back] = urls || [];
  const label = over ? `The back of the card: ${craftOf(craft).title}. ${craftOf(craft).power}` : `${person.name}, level ${person.level}. Turn the card over`;
  return (
    <button ref={ref} type="button" {...handlers} onClick={() => setTurns(turns + 1)} disabled={turned !== undefined} aria-label={label} className={`tilt live block w-full touch-pan-y rounded-2xl text-center ${seen ? '' : 'still'} ${className}`}>
      <span className="tilt-in" style={{ containerType: 'inline-size' }}>
        <span className={`turner aspect-[5/7] w-full ${over ? 'turned' : ''}`}>
          <span className="absolute inset-0 block">
            {urls ? (
              <span className="absolute inset-0 block animate-fade">
                <span className="absolute inset-x-[7%] bottom-[16%] top-[7%] block overflow-hidden"><span className="absolute -inset-x-[8.14%] -bottom-[20.78%] -top-[9.09%] block"><View craft={craft} rank={rank} stage={now + 1} sky={sky} land={land} /></span></span>
                <img src={frame} alt="" draggable={false} className="live-layer" />
                {now > 2 && <span className="live-foil" style={{ maskImage: `url(${frame})`, WebkitMaskImage: `url(${frame})` }} />}
                <span className="live-layer" style={{ '--deep': 1.1 }}><img src={body} alt="" draggable={false} className="live-person h-full w-full" /></span>
                <img src={top} alt="" draggable={false} className="live-layer" />
                <Words person={person} stage={now} />
                <span className="glare" />
              </span>
            ) : <span className={`absolute inset-x-[5.3%] bottom-[2.4%] top-[6.2%] rounded-[4%] border border-line-2 bg-[#F2EFE9] ${failed ? '' : 'animate-pulse'}`}>{failed && <Words person={person} stage={0} />}</span>}
          </span>
          {urls && <Back person={person} stage={now} url={back} line={Math.floor(turns / 2)} />}
        </span>
      </span>
    </button>
  );
}

// The same person out of the card, in the landscape of another stage. The pictures of the tale.
export function Scene({ person, scenery, className = '' }) {
  const { craft, rank, art, level } = person;
  const [ref, handlers] = useTilt();
  const seen = useSeen(ref);
  const [land] = usePictureOf(['sky', 'land'].map((part) => ({ craft, rank, stage: scenery, art: null, part })));
  const [body] = usePictureOf([{ craft, rank, stage: stageOf(level) + 1, art: art || null, part: 'person' }]);
  return (
    <div ref={ref} {...handlers} aria-hidden="true" className={`tilt live relative overflow-hidden bg-canvas ${seen ? '' : 'still'} ${className}`} style={{ containerType: 'inline-size' }}>
      <div className="absolute inset-x-0 bottom-0 aspect-[720/838] overflow-hidden">
        <div className="absolute inset-x-0 top-0 aspect-[5/7]">
          {land && <div key={scenery} className="absolute inset-0 animate-fade"><View craft={craft} rank={rank} stage={scenery} sky={land[0]} land={land[1]} /></div>}
          {body && <span className="live-layer animate-fade" style={{ '--deep': 1.1 }}><img src={body[0]} alt="" draggable={false} className="live-person h-full w-full" /></span>}
        </div>
      </div>
    </div>
  );
}
