import { SUITS } from '../../lib/soldiers';

// How far the month is, with a mark where each suit opens.
export default function MonthBar({ total, cut }) {
  return (
    <div role="img" aria-label={`${total} of 100 points this month`} className="pb-6 pt-1">
      <div className="relative h-2.5 rounded-full bg-[#E1E5E3]">
        <span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(2, total)}%` }} />
        {cut.map((c, i) => (
          <span key={SUITS[i + 1].name}>
            <span className={`absolute -top-[3px] h-4 w-[3px] -translate-x-1/2 rounded ${total >= c ? 'bg-brand-dark' : 'bg-line-2'}`} style={{ left: `${c}%` }} />
            <span className={`absolute top-4 text-[12px] ${['-translate-x-1/2', '-translate-x-1/2', '-translate-x-[68%]', '-translate-x-[68%]'][i]} ${total >= c ? 'font-semibold text-brand' : 'text-ink-3'}`} style={{ left: `${c}%` }}>{SUITS[i + 1].name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
