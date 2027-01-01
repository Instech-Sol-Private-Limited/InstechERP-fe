'use client';

import { useTilt } from '../hooks/useTilt';
import Words from './cards/Words';

// Three ready cards, drawn beforehand with lib/portrait, so that the sign-in page does not load the drawing code.
const CARDS = [
  { file: 'design', person: { name: 'The Architect', job: 'UI/UX Design', level: 15 }, stage: 3, className: 'z-0 -mr-[6%] w-[35%] -rotate-[9deg]', delay: '.1s' },
  { file: 'code', person: { name: 'The Codesmith', job: 'Development', level: 25 }, stage: 5, className: 'z-10 w-[41%]', delay: '.25s' },
  { file: 'money', person: { name: 'The Keeper of Coins', job: 'Accounts', level: 20 }, stage: 4, className: 'z-0 -ml-[6%] w-[35%] rotate-[9deg]', delay: '.4s' },
];

function LoginCard({ file, person, stage, className, delay }) {
  const [ref, handlers] = useTilt();
  return (
    <span className={`relative block transition-[translate] duration-300 ease-out hover:z-20 hover:-translate-y-2 ${className}`}>
      <span className="block" style={{ animation: `fan .7s cubic-bezier(.2,.7,.2,1) ${delay} both` }}>
        <span ref={ref} {...handlers} className="tilt relative block text-center">
          <span className="tilt-in aspect-[5/7] w-full" style={{ containerType: 'inline-size' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/card-kit/login/${file}.webp`} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full" />
            <Words person={person} stage={stage} />
            <span className="glare" />
          </span>
        </span>
      </span>
    </span>
  );
}

export default function LoginCards() {
  return <div aria-hidden="true" className="flex w-full max-w-[600px] items-center justify-center">{CARDS.map((c) => <LoginCard key={c.file} {...c} />)}</div>;
}
