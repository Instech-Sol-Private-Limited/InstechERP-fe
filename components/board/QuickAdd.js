'use client';

import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';

// Type a title, press Enter, type the next one. Everything else can be filled in later.
export default function QuickAdd({ label = 'Add a task', onAdd }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const input = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    if (await onAdd(title.trim())) setTitle('');
    setSaving(false);
    input.current?.focus();
  };
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-quiet btn-sm mt-1.5 w-full justify-start hover:bg-ink/5"><Plus size={15} strokeWidth={1.75} /> {label}</button>;
  return (
    <form onSubmit={submit} className="mt-2">
      <input
        ref={input} autoFocus aria-label="What has to be done" placeholder="What has to be done" maxLength={160} value={title} readOnly={saving}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        onBlur={() => !title.trim() && !saving && setOpen(false)}
        className="input"
      />
      <p className="mt-1 px-1 text-[13px] text-ink-3">Enter adds it, Escape closes</p>
    </form>
  );
}
