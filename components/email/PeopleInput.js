'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { isAddress, personName, personText } from '../../lib/mail';

// "Ali <ali@x.com>, sara@x.com" becomes two people. What is not an address stays in the field.
function parse(text) {
  const people = [];
  const rest = [];
  for (const part of text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)) {
    const match = part.match(/^(.*?)\s*<([^<>]+)>$/);
    const address = (match ? match[2] : part).trim();
    if (isAddress(address)) people.push({ name: match ? match[1].replace(/^"|"$/g, '') : '', address });
    else rest.push(part);
  }
  return { people, rest: rest.join(', ') };
}

export default function PeopleInput({ label, value, onChange, autoFocus, action }) {
  const [text, setText] = useState('');
  const take = (typed, complain) => {
    const { people, rest } = parse(typed);
    if (people.length) onChange([...value, ...people.filter((p) => !value.some((v) => v.address.toLowerCase() === p.address.toLowerCase()))]);
    setText(rest);
    if (rest && complain) toast.error(`"${rest}" is not a complete email address`);
  };
  return (
    <div className="flex items-start gap-3 border-b border-line py-1.5">
      <span className="w-8 shrink-0 pt-1.5 text-[13px] text-ink-3">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {value.map((p) => (
          <span key={p.address} title={personText(p)} className="inline-flex h-7 max-w-full items-center gap-1 rounded-md bg-ink/5 pl-2 text-[13px]">
            <span className="truncate">{personName(p)}</span>
            <button type="button" aria-label={`Remove ${personName(p)}`} onClick={() => onChange(value.filter((v) => v !== p))} className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 hover:text-ink"><X size={13} strokeWidth={1.5} /></button>
          </span>
        ))}
        <input
          type="text"
          inputMode="email"
          autoCapitalize="none"
          autoComplete="off"
          aria-label={label}
          data-autofocus={autoFocus || undefined}
          value={text}
          onChange={(e) => (/[,;]\s*$/.test(e.target.value) ? take(e.target.value) : setText(e.target.value))}
          onBlur={() => text.trim() && take(text, true)}
          onPaste={(e) => { const pasted = e.clipboardData.getData('text'); if (/[,;\n<]/.test(pasted)) { e.preventDefault(); take(pasted); } }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) take(text, true); }
            if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          className="h-8 min-w-[140px] flex-1 bg-transparent text-base focus:outline-none sm:text-sm"
        />
      </div>
      {action}
    </div>
  );
}
