import localFont from 'next/font/local';

export const serif = localFont({ src: '../../app/fonts/gloock.woff2', weight: '400', display: 'swap', preload: false });
// The words on the paper of each stage: [name, job, level].
const INK = [['#15171B', '#5C574D', '#15171B'], ['#15171B', '#454950', '#15171B'], ['#15171B', '#2E3238', '#15171B'], ['#FFF', '#FFF', '#FFF'], ['#FFF', '#E8CB85', '#15171B'], ['#FFF', '#FFF', '#15171B'], ['#FFF', '#E8CB85', '#15171B']];
// Sizes are parts of the card's width, so that the words grow and shrink with it.
export const wide = (n) => `${n}cqw`;
const fit = (text, size, room) => Math.min(size, room / Math.max(1, text.length * 0.5));

// Level, name and job, laid over the picture of the card.
export default function Words({ person, stage }) {
  const name = String(person.name || '').trim();
  const job = person.job || person.department || '';
  const [first, second, third] = INK[stage];
  const room = stage > 4 ? 62 : 78;
  return (
    <>
      <span className={`${serif.className} absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center leading-none`} style={{ left: '13.9%', top: '11.7%', fontSize: wide(String(person.level).length > 2 ? 3.3 : 4.5), color: third }}><span className="sr-only">Level </span>{person.level}</span>
      <span className={`absolute inset-x-[9%] flex flex-col items-center justify-center ${stage > 3 ? 'bottom-[5.8%] h-[11%]' : 'bottom-[4.6%] h-[11.6%]'}`}>
        <span className={`${serif.className} block max-w-full truncate leading-[1.15]`} style={{ fontSize: wide(fit(name, 7.6, room)), color: first }}>{name}</span>
        <span className="block max-w-full truncate font-semibold leading-[1.3]" style={{ fontSize: wide(fit(job, 4.1, room)), color: second }}>{job}</span>
      </span>
    </>
  );
}
