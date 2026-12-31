import { Lock } from 'lucide-react';
import { SUITS } from '../../lib/avatars';
import { taleOf } from '../../lib/avatarStory';
import { formatMonth } from '../../lib/people';
import { Card } from '../ui';

// The tale of the month. Each suit opens one more part.
export default function Tale({ me }) {
  const { name, parts } = taleOf(me.today, me.craft);
  return (
    <Card title={name} description={`The tale of ${formatMonth(me.today.slice(0, 7)).split(' ')[0]}. Each suit opens one more part.`} flush>
      <ol className="divide-y divide-line">
        {parts.map((text, i) => {
          const open = i <= me.month.suit;
          return (
            <li key={i} className="flex gap-4 px-5 py-3.5">
              <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${open ? 'text-white' : 'bg-canvas text-ink-3'}`} style={open ? { backgroundColor: SUITS[i].colour } : undefined}>{open ? i + 1 : <Lock size={12} strokeWidth={2} />}</span>
              {open ? <p className="text-ink-2">{text}</p> : <p className="text-ink-3">Opens with the {SUITS[i].name} suit, at {me.cut[i - 1]} points</p>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
