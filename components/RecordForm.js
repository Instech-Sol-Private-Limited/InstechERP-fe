'use client';

import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { errorText } from '../lib/people';
import { useConfirm } from './Confirm';
import { useDialog } from './useDialog';

export function Field({ label, hint, optional, children, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-[13px] text-ink-2">
        {label}
        {optional && <span className="text-ink-3"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] text-ink-3">{hint}</span>}
    </label>
  );
}

// A field is { name, label, type, options, wide, hint, optional, required, render(form, set), ...input props }.
export function FieldGrid({ fields, form, set }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.filter(Boolean).map(({ name, label, type = 'text', options, wide, hint, optional, render, ...props }) => {
        const span = wide ? 'sm:col-span-2' : '';
        if (render) return <div key={name} className={`min-w-0 ${span}`}>{render(form, set)}</div>;
        const shared = { ...props, name, value: form[name] ?? '', onChange: (e) => set({ [name]: e.target.value }), className: 'input' };
        return (
          <Field key={name} label={label} hint={hint} optional={optional} className={span}>
            {options ? (
              <select {...shared}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
            ) : type === 'textarea' ? (
              <textarea {...shared} />
            ) : (
              <input type={type} {...(type === 'number' && { min: 0, step: 'any', inputMode: 'decimal' })} {...shared} />
            )}
          </Field>
        );
      })}
    </div>
  );
}

// The panel used to add or edit anything. `sections` is [{ title, fields }], or a function of the form.
// `derive(patch, form)` can return further changes that follow from an edit.
export default function RecordForm({ title, description, initial, sections, derive, summary, submitLabel = 'Save', onSave, onClose }) {
  const [form, setForm] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirm = useConfirm();
  const id = useId();

  const set = (patch) => {
    setDirty(true);
    setForm((f) => ({ ...f, ...patch, ...(derive?.(patch, f) || {}) }));
  };
  const close = async () => {
    if (saving) return;
    if (dirty && !(await confirm({ title: 'Discard your changes?', body: 'What you typed has not been saved.', action: 'Discard' }))) return;
    onClose();
  };
  const ref = useDialog(close);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if ((await onSave(form)) !== false) return onClose();
    } catch (err) {
      toast.error(errorText(err, 'Could not save. Please try again.'));
    }
    setSaving(false);
  };
  const groups = typeof sections === 'function' ? sections(form) : sections;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 animate-fade" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form ref={ref} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="flex h-full w-full max-w-xl flex-col bg-surface shadow-float animate-drawer focus:outline-none">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={id} className="text-lg leading-6">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={close} className="btn-icon -mr-2 -mt-1"><X size={18} strokeWidth={1.5} /></button>
        </div>
        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-5">
          {groups.map((g, i) => (
            <fieldset key={g.title || i} className="min-w-0">
              {g.title && <legend className="mb-3 font-medium text-ink">{g.title}</legend>}
              <FieldGrid fields={g.fields} form={form} set={set} />
            </fieldset>
          ))}
        </div>
        <div className="border-t border-line px-5 py-4">
          {summary && <div className="mb-3">{summary(form)}</div>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-secondary">Cancel</button>
            <button disabled={saving} className="btn-primary">{saving ? 'Saving…' : submitLabel}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
