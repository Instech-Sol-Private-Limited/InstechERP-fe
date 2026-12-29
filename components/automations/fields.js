'use client';

import { useId, useRef } from 'react';
import { showDetails, storeDetails } from '../../lib/automations';

// A text box that can mention details of the event, such as [Employee name].
export function DetailText({ label, value, onChange, fields, long, optional, max }) {
  const ref = useRef(null);
  const id = useId();
  const shown = showDetails(value, fields);
  const insert = (e) => {
    const field = fields.find((f) => f.key === e.target.value);
    const at = ref.current?.selectionStart ?? shown.length;
    const text = `${shown.slice(0, at)}[${field.label}]${shown.slice(ref.current?.selectionEnd ?? at)}`;
    onChange(storeDetails(text, fields));
    const caret = at + field.label.length + 2;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(caret, caret);
    });
  };
  const Box = long ? 'textarea' : 'input';
  return (
    <div>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <label htmlFor={id} className="text-[13px] text-ink-2">{label}{optional && <span className="text-ink-3"> (optional)</span>}</label>
        <select aria-label={`Insert a detail into ${label}`} value="" onChange={insert} className="max-w-[10rem] cursor-pointer bg-transparent text-right text-[13px] font-medium text-brand">
          <option value="">Insert a detail</option>
          {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
      </div>
      <Box ref={ref} id={id} className="input" maxLength={max} value={shown} onChange={(e) => onChange(storeDetails(e.target.value, fields))} />
    </div>
  );
}

// One check: a detail, how to compare it, and a value.
export function ConditionFields({ condition, onChange, fields, operators, noValue, label }) {
  const id = useId();
  const field = fields.find((f) => f.key === condition.field);
  const choose = (key) => {
    const next = fields.find((f) => f.key === key);
    onChange(next ? { field: key, op: operators[next.type][0][0], value: next.type === 'choice' ? String(next.options[0].value) : '' } : { field: '', op: '', value: '' });
  };
  const value = { 'aria-label': `${label}: value`, className: 'input', value: condition.value ?? '', onChange: (e) => onChange({ ...condition, value: e.target.value }) };
  return (
    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
      <select aria-label={`${label}: what to check`} className="input" value={condition.field} onChange={(e) => choose(e.target.value)}>
        <option value="">Choose a detail</option>
        {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
      {field && (
        <select aria-label={`${label}: how to compare`} className="input" value={condition.op} onChange={(e) => onChange({ ...condition, op: e.target.value })}>
          {operators[field.type].map(([op, text]) => <option key={op} value={op}>{text}</option>)}
        </select>
      )}
      {field && !noValue.includes(condition.op) && (
        field.type === 'choice' ? (
          <select {...value}>{field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        ) : (
          <>
            <input {...value} type={{ number: 'number', date: 'date' }[field.type] || 'text'} step="any" list={field.suggestions ? id : undefined} />
            {field.suggestions && <datalist id={id}>{field.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
          </>
        )
      )}
    </div>
  );
}
