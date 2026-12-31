import { SUITS, headOf, pictureOf } from '../../lib/soldiers';

// A drawn picture of a soldier. Until somebody has chosen one, only its shadow shows.
export function Figure({ look, rank, suit, picture, className = '' }) {
  return (
    <span className={`block ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture || pictureOf(look || 'omar', rank, suit || 0)} alt="" draggable={false} loading="lazy" className={`mx-auto block aspect-[400/570] h-full w-full object-contain object-bottom ${picture || look ? '' : 'opacity-25 brightness-0'}`} />
    </span>
  );
}

export function Head({ look, picture, className = 'h-16 w-16 rounded-xl' }) {
  return (
    <span className={`block shrink-0 overflow-hidden bg-brand-tint ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture || headOf(look || 'omar')} alt="" draggable={false} className={`h-full w-full object-cover ${picture || look ? '' : 'opacity-25 brightness-0'}`} />
    </span>
  );
}

// The light behind a soldier, in the colour of the suit.
export const glow = (suit) => ({ background: `radial-gradient(60% 52% at 50% 46%, color-mix(in srgb, ${SUITS[suit].colour} 78%, #fff), ${SUITS[suit].colour})` });
