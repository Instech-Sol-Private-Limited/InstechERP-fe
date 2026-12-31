import { SUITS, gearOf, headOf, isWoman, pictureOf } from '../../lib/avatars';

const layer = 'absolute inset-0 h-full w-full object-contain object-bottom';

// A drawn avatar with its work tool. Until somebody has chosen a look, only its shadow holds the tool.
// `picture` is one of somebody's own face; `kit` says how it was made, and `woman` which build it has.
export function Figure({ look, rank, suit, craft, picture, kit = 2, woman = isWoman(look), className = '' }) {
  const worn = suit || 0;
  return (
    <span className={`block ${className}`}>
      <span className="relative mx-auto block aspect-[400/570] h-full max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture || pictureOf(look || 'omar', rank, worn)} alt="" draggable={false} loading="lazy" className={`${layer} ${picture || look ? '' : 'opacity-40 brightness-0'}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {craft && !(picture && kit < 2) && <img src={gearOf(craft, woman, rank, worn)} alt="" draggable={false} loading="lazy" className={layer} />}
      </span>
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

// The light behind an avatar, in the colour of the suit.
export const glow = (suit) => ({ background: `radial-gradient(60% 52% at 50% 46%, color-mix(in srgb, ${SUITS[suit].colour} 78%, #fff), ${SUITS[suit].colour})` });
