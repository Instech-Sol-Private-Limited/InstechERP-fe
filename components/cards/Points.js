import { PARTS } from '../../lib/cards';

export const Bar = ({ value, most }) => <div aria-hidden="true" className="h-1.5 rounded-full bg-[#E7EBE9]"><span className="block h-full origin-left animate-grow rounded-full bg-brand transition-[width] duration-500" style={{ width: `${most ? Math.min(100, (value / most) * 100) : 0}%` }} /></div>;

// The five parts of a month. A part that cannot give points to this person is left out.
export function Parts({ points, most, className = '' }) {
  return (
    <ul className={className}>
      {PARTS.map(([name, about], i) => most[i] > 0 && (
        <li key={name} title={about}>
          <p className="text-[13px] text-ink-3">{name}</p>
          <p className="mb-2"><b className="text-[17px] font-semibold">{points[i]}</b> <span className="ml-0.5 text-[13px] text-ink-3">of {most[i]}</span></p>
          <Bar value={points[i]} most={most[i]} />
        </li>
      ))}
    </ul>
  );
}
