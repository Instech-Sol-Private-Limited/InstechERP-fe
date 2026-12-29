'use client';

import { X } from 'lucide-react';
import { ROLE_LABELS } from '../../lib/nav';

export function personLabel(who, people, users) {
  if (who.startsWith('role:')) return `Everyone who is ${ROLE_LABELS[who.slice(5)] || who.slice(5)}`;
  if (who.startsWith('user:')) return users.find((u) => u._id === who.slice(5))?.name || 'Someone who left';
  return people.find((p) => p.key === who)?.label || 'Not available for this start';
}

// Who a step reaches: people the event is about, everyone with a role, or somebody by name.
export default function PeoplePicker({ label, value, onChange, people, roles, users }) {
  const add = (who) => who && !value.includes(who) && onChange([...value, who]);
  const free = (list) => list.filter(([who]) => !value.includes(who));
  const groups = [
    ['From what happened', free(people.map((p) => [p.key, p.label]))],
    ['Everyone with a role', free(roles.map((r) => [`role:${r}`, ROLE_LABELS[r] || r]))],
    ['One person', free(users.map((u) => [`user:${u._id}`, `${u.name}, ${ROLE_LABELS[u.role] || u.role}`]))],
  ].filter(([, items]) => items.length);
  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {value.map((who) => {
            const text = personLabel(who, people, users);
            return (
              <li key={who} className="inline-flex h-8 max-w-full items-center rounded-lg bg-brand-tint pl-3 text-[13px] text-brand">
                <span className="truncate">{text}</span>
                <button type="button" aria-label={`Remove ${text}`} onClick={() => onChange(value.filter((w) => w !== who))} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:text-ink"><X size={14} strokeWidth={1.5} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <select aria-label={label} className="input" value="" onChange={(e) => add(e.target.value)}>
        <option value="">{value.length ? 'Add someone else' : 'Choose who'}</option>
        {groups.map(([title, items]) => <optgroup key={title} label={title}>{items.map(([who, text]) => <option key={who} value={who}>{text}</option>)}</optgroup>)}
      </select>
    </div>
  );
}
