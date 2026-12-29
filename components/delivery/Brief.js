import { ExternalLink } from 'lucide-react';
import { dayText } from '../../lib/delivery';

const Part = ({ title, children }) => <section className="break-inside-avoid"><h3 className="text-[13px] font-normal text-ink-3">{title}</h3><div className="mt-1 break-words text-ink">{children}</div></section>;
const Text = ({ children }) => <p className="max-w-2xl whitespace-pre-line">{children}</p>;
const Bullets = ({ items }) => <ul className="max-w-2xl list-disc space-y-1 pl-5 marker:text-ink-3">{items.map((t, i) => <li key={`${t} ${i}`}>{t}</li>)}</ul>; // eslint-disable-line react/no-array-index-key

// What was agreed with the client. The same for managers, developers and on paper.
export default function Brief({ brief: b, printed = false }) {
  const facts = [['Technology', b.technology], ['Website', b.website], ['Where you talk to the client', !printed && b.channel], ['Who has the logins', !printed && b.access], ['Locked on', b.lockDate && dayText(b.lockDate)]].filter(([, value]) => value);
  return (
    <div className="space-y-5">
      {b.overview && <Part title="Overview"><Text>{b.overview}</Text></Part>}
      {b.included?.length > 0 && <Part title="Included"><Bullets items={b.included} /></Part>}
      {b.excluded?.length > 0 && <Part title="Not included"><Bullets items={b.excluded} /></Part>}
      {b.design && <Part title="Design"><Text>{b.design}</Text></Part>}
      {b.notes && !printed && <Part title="Notes for the team"><Text>{b.notes}</Text></Part>}
      {facts.length > 0 && <dl className="grid gap-4 sm:grid-cols-2">{facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[13px] text-ink-3">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>}
      {b.links?.length > 0 && !printed && <Part title="Links"><ul className="space-y-1">{b.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer" className="link inline-flex max-w-full items-center gap-1.5"><span className="truncate">{l.label || l.url}</span> <ExternalLink size={14} strokeWidth={1.5} className="shrink-0" /></a></li>)}</ul></Part>}
    </div>
  );
}
export const isEmptyBrief = (b) => !b || !(b.overview || b.included?.length || b.excluded?.length || b.design || b.notes || b.technology || b.website || b.links?.length);
