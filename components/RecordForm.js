'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import { errorText } from '../lib/people';
import AiHelp from './ai/AiHelp';
import FillForm, { canFill } from './ai/FillForm';
import { useAi } from '../hooks/useAi';
import { reportDraft, takeHandOver } from '../lib/ai';
import { useConfirm } from './Confirm';
import { useLeave } from './SidePanel';
import { useDialog } from './useDialog';

// What is wrong with a field, by name, shown right below it.
const ErrorsContext = createContext({});
// The drafts of the AI that were used in this form, by field.
const DraftsContext = createContext(null);
// What the AI may know about the form: a function of the field it writes for.
const AboutContext = createContext(null);

// Longer texts get the AI help by themselves. Not where it could only guess, such as an address or bank details.
const LONG = 500;
const NO_AI = ['address', 'clientAddress', 'payTo', 'links', 'profiles', 'niches', 'signature'];
const helps = ({ name, type, ai, wide, maxLength = LONG }) => (ai === undefined ? type === 'textarea' && wide && maxLength >= LONG && !NO_AI.includes(name) : !!ai);

export function Field({ label, hint, optional, name, children, className = '' }) {
  const error = useContext(ErrorsContext)[name];
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-[13px] text-ink-2">
        {label}
        {optional && <span className="text-ink-3"> (optional)</span>}
      </span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-[13px] font-medium text-bad">{error}</span> : hint && <span className="mt-1.5 block text-[13px] text-ink-3">{hint}</span>}
    </label>
  );
}

// A field is { name, label, type, options, wide, hint, optional, required, render(form, set), ...input props }.
// A longer textarea offers help with the text. `ai: { original }` is for an answer to a message, `ai: false` switches it off.
export function FieldGrid({ fields, form, set }) {
  const errors = useContext(ErrorsContext);
  const drafts = useContext(DraftsContext);
  const about = useContext(AboutContext);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.filter(Boolean).map(({ name, label, type = 'text', options, wide, hint, optional, render, ai, ...props }) => {
        const help = helps({ name, type, ai, wide, maxLength: props.maxLength });
        const span = wide ? 'sm:col-span-2' : '';
        if (render) return <div key={name} className={`min-w-0 ${span}`}>{render(form, set)}</div>;
        const shared = { ...props, name, value: form[name] ?? '', onChange: (e) => set({ [name]: e.target.value }), className: `input ${errors[name] ? 'border-bad' : ''}`, 'aria-invalid': errors[name] ? true : undefined };
        const field = (
          <Field key={name} name={name} label={label} hint={hint} optional={optional} className={help ? '' : span}>
            {options ? (
              <select {...shared}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
            ) : type === 'textarea' ? (
              <textarea {...shared} />
            ) : (
              <input type={type} {...(type === 'number' && { min: 0, step: 'any', inputMode: 'decimal' })} {...shared} />
            )}
          </Field>
        );
        if (!help) return field;
        const use = (text, draft) => {
          const before = form[name];
          const others = drafts?.current[name];
          set({ [name]: text });
          if (drafts) drafts.current[name] = draft;
          return () => { set({ [name]: before }); if (drafts) drafts.current[name] = others; };
        };
        return <div key={name} className={`relative min-w-0 ${span}`}>{field}<AiHelp corner feature={ai ? 'request' : 'text'} text={form[name] || ''} original={ai?.original} form={ai || !about ? '' : () => about(name, label)} max={props.maxLength} onUse={use} /></div>;
      })}
    </div>
  );
}

const problemOf = (el) => {
  const v = el.validity;
  if (v.valueMissing) return el.tagName === 'SELECT' ? 'Choose one' : 'Fill this in';
  if (v.typeMismatch) return el.type === 'email' ? 'This is not a full email address' : 'Start the address with https://';
  return el.validationMessage;
};

// The panel used to add or edit anything. `sections` is [{ title, fields, more }], or a function of the form.
// A section with `more` stays folded until somebody needs it.
// `derive(patch, form)` can return further changes that follow from an edit.
export default function RecordForm({ title, description, initial, sections, derive, summary, submitLabel = 'Save', onSave, onClose }) {
  const [form, setForm] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [closing, leave] = useLeave(onClose);
  const last = useRef(null);
  const drafts = useRef({});
  const confirm = useConfirm();
  const ai = useAi();
  const [filling, setFilling] = useState(false);
  // Opened by Ask AI: what it prepared is read into the fields at once.
  const [prepared, setPrepared] = useState('');
  useEffect(() => {
    const text = takeHandOver();
    if (text) { setPrepared(text); setFilling(true); }
  }, []);
  const id = useId();

  const set = (patch) => {
    setDirty(true);
    setFailure('');
    setErrors((e) => (Object.keys(patch).some((k) => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))) : e));
    setForm((f) => ({ ...f, ...patch, ...(derive?.(patch, f) || {}) }));
  };
  const close = async () => {
    if (saving) return;
    if (dirty && !(await confirm({ title: 'Discard your changes?', body: 'What you typed has not been saved.', action: 'Discard' }))) return;
    leave();
  };
  const ref = useDialog(close);
  const submit = async (e) => {
    e.preventDefault();
    if (closing) return;
    const wrong = [...e.currentTarget.elements].filter((el) => el.willValidate && !el.checkValidity());
    if (wrong.length) {
      setErrors(Object.fromEntries(wrong.filter((el) => el.name).map((el) => [el.name, problemOf(el)])));
      const folded = wrong[0].closest('details');
      if (folded) folded.open = true;
      if (wrong[0].name) wrong[0].focus();
      else wrong[0].reportValidity();
      return;
    }
    setFailure('');
    setSaving(true);
    try {
      if ((await onSave(form)) !== false) {
        Object.entries(drafts.current).forEach(([name, draft]) => reportDraft(draft, form[name]));
        leave();
        return;
      }
    } catch (err) {
      setFailure(errorText(err, 'Could not save. Please try again.'));
      requestAnimationFrame(() => last.current?.scrollIntoView({ block: 'nearest' }));
    }
    setSaving(false);
  };
  // A field says what is wrong once somebody has typed in it and moved on, never while they type.
  const leaving = (e) => {
    const el = e.target;
    if (el.name && el.value && el.willValidate && !el.checkValidity()) setErrors((now) => ({ ...now, [el.name]: problemOf(el) }));
  };
  const groups = typeof sections === 'function' ? sections(form) : sections;
  const fields = groups.flatMap((g) => g.fields || []).filter(Boolean);
  const plain = canFill(fields, prepared ? 1 : 3);
  const about = (name, label) => {
    const filled = fields.filter((f) => f.name !== name && !f.render && f.type !== 'password' && String(form[f.name] ?? '').trim())
      .map((f) => `${f.label}: ${f.options ? f.options.find(([v]) => String(v) === String(form[f.name]))?.[1] || '' : form[f.name]}`);
    return filled.length ? [`Form: ${title}`, `Field to write: ${label}`, ...filled].join('\n') : '';
  };

  return (
    <div className={`fixed inset-0 z-50 flex justify-end bg-ink/30 ${closing ? 'animate-fade-out' : 'animate-fade'}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form ref={ref} noValidate onSubmit={submit} onBlur={leaving} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className={`flex h-full w-full max-w-xl flex-col bg-surface shadow-float focus:outline-none ${closing ? 'animate-drawer-out' : 'animate-drawer'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={id} className="text-lg font-semibold leading-6">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
          </div>
          <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-1">
            {ai?.fill && plain.length > 0 && <button type="button" aria-expanded={filling} onClick={() => setFilling(!filling)} className="btn-quiet btn-sm text-brand"><Sparkles size={15} strokeWidth={1.75} /> <span>Fill in<span className="max-sm:hidden"> from a text</span></span></button>}
            <button type="button" aria-label="Close" onClick={close} className="btn-icon"><X size={18} strokeWidth={1.5} /></button>
          </div>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {filling && <FillForm key={prepared} start={prepared} title={title} fields={plain} form={form} set={set} onClose={() => setFilling(false)} />}
          <AboutContext.Provider value={about}><DraftsContext.Provider value={drafts}><ErrorsContext.Provider value={errors}>
            {groups.map((g, i) => (g.more ? (
              <details key={g.title} className="group rounded-lg border border-line">
                <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-2 font-medium transition-colors hover:bg-canvas [&::-webkit-details-marker]:hidden">
                  <span>{g.title}{g.about && <span className="block text-[13px] font-normal text-ink-3">{g.about}</span>}</span>
                  <ChevronDown size={16} strokeWidth={1.75} className="shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 pt-2"><FieldGrid fields={g.fields} form={form} set={set} /></div>
              </details>
            ) : (
              <fieldset key={g.title || i} className="min-w-0">
                {g.title && <legend className="mb-3 font-semibold text-ink">{g.title}</legend>}
                <FieldGrid fields={g.fields} form={form} set={set} />
              </fieldset>
            )))}
          </ErrorsContext.Provider></DraftsContext.Provider></AboutContext.Provider>
        </div>
        <div className="border-t border-line px-5 py-4">
          {summary && <div className="mb-3">{summary(form)}</div>}
          {failure && <p ref={last} role="alert" className="mb-3 rounded-lg bg-bad-tint px-3 py-2.5 font-medium text-bad">{failure}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-secondary">Cancel</button>
            <button disabled={saving} className="btn-primary">{saving ? 'Saving…' : submitLabel}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
