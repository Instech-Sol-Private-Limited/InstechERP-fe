import { usePictures } from '../../contexts/PicturesContext';
import { TIERS } from '../../lib/cards';
import { Mark } from '../Brand';

// One person's card. Small ones leave out the level. `tier` is null when colleagues don't see each other's card of the month.
export default function MemberCard({ name, job, level, tier, className = '' }) {
  const picture = usePictures()[name];
  const t = TIERS[tier || 0];
  const letters = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  const face = 'h-11 w-11 shrink-0 rounded-xl';
  return (
    <span className={`flex aspect-[1.586] w-full flex-col justify-between rounded-2xl p-[18px] text-left shadow-lift ${t.card} ${className}`}>
      <span className="flex items-start justify-between">
        <Mark plain={t.dark} className="h-[18px] w-auto" />
        {tier !== null && <span className="text-[13px] font-semibold leading-[18px]">{t.name}</span>}
      </span>
      <span className="flex items-center gap-3">
        {picture ? <img src={picture} alt="" className={`${face} object-cover`} /> /* eslint-disable-line @next/next/no-img-element */ : <span aria-hidden="true" className={`${face} ${t.face} flex items-center justify-center font-semibold`}>{letters}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold leading-5">{name}</span>
          <span className="block truncate text-[13px] leading-5 opacity-75">{job}</span>
        </span>
        {level && <span className="shrink-0 text-right leading-5"><span className="block text-[12px] opacity-75">Level</span><span className="block text-[17px] font-semibold">{level}</span></span>}
      </span>
    </span>
  );
}
