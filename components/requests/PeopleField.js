'use client';

import { useState } from 'react';
import { SearchInput } from '../ui';

// Chooses one, several or all employees.
export default function PeopleField({ people, chosen, onChange }) {
  const [query, setQuery] = useState('');
  const shown = people.filter((p) => `${p.employeeName} ${p.department || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const all = shown.length > 0 && shown.every((p) => chosen.includes(p._id));
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const toggleAll = () => onChange(all ? chosen.filter((id) => !shown.some((p) => p._id === id)) : [...new Set([...chosen, ...shown.map((p) => p._id)])]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-ink-2">Who{chosen.length > 0 && <span className="text-ink-3">, {chosen.length} chosen</span>}</legend>
      <SearchInput value={query} onChange={setQuery} placeholder="Search name or department" className="sm:w-full" />
      <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line">
        {shown.length > 1 && <label className="flex items-center gap-2.5 border-b border-line px-3 py-2 font-medium"><input type="checkbox" checked={all} onChange={toggleAll} /> {query ? 'Everyone found' : 'Everyone'}</label>}
        {shown.map((p) => <label key={p._id} className="flex items-center gap-2.5 px-3 py-2"><input type="checkbox" checked={chosen.includes(p._id)} onChange={() => toggle(p._id)} /> {p.employeeName}{p.department && <span className="text-[13px] text-ink-3">{p.department}</span>}</label>)}
        {!shown.length && <p className="px-3 py-4 text-ink-3">Nobody found</p>}
      </div>
    </fieldset>
  );
}
