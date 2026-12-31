import { plural } from '../../lib/people';
import { rivalOf, rivalPicture } from '../../lib/avatars';

// The rival of the week. Every finished task of the team takes some of its power away.
export default function Rival({ today, goal, small }) {
  const rival = rivalOf(today);
  const left = Math.max(0, goal.count - goal.done);
  const beaten = !left;
  return (
    <section className="relative overflow-hidden rounded-xl bg-brand-dark text-white">
      <div className={`flex items-center gap-x-6 gap-y-2 p-5 ${small ? '' : 'sm:gap-x-8 sm:px-8'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={rivalPicture(rival.id, beaten)} alt="" draggable={false} className={`shrink-0 ${small ? 'h-28 w-28' : 'h-28 w-28 sm:h-44 sm:w-44'}`} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-white/75">{beaten ? 'Beaten this week' : 'Rival of this week'}</p>
          <h2 className={small ? 'text-[17px] font-semibold leading-6 text-white' : 'text-xl font-semibold leading-7 text-white'}>{rival.name}</h2>
          <p className="mt-1 text-white/90">{beaten ? rival.beaten : small ? rival.about : `${rival.about} "${rival.says}"`}</p>
          <div role="img" aria-label={`${goal.done} of ${goal.count} tasks finished`} className="mt-3 h-2.5 max-w-md rounded-full bg-white/20"><span className="block h-full rounded-full bg-brand-light transition-[width] duration-500" style={{ width: `${(left / goal.count) * 100}%` }} /></div>
          <p className="mt-1.5 text-[13px] text-white/75">{beaten ? `Everybody who helped gets ${plural(goal.points, 'point')}. A new rival comes on Monday.` : `The team needs ${left} more finished ${left === 1 ? 'task' : 'tasks'}. Everybody who helps gets ${plural(goal.points, 'point')}.`}</p>
        </div>
      </div>
    </section>
  );
}
