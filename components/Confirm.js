'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { useDialog } from './useDialog';

const ConfirmContext = createContext(null);

function Dialog({ title, body, action = 'Delete', danger = true, input, onDone }) {
  const [text, setText] = useState('');
  const ref = useDialog(() => onDone(null));
  const submit = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onDone(input ? text.trim() : true);
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 p-4 animate-fade sm:items-center">
      <form ref={ref} onSubmit={submit} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="w-full max-w-md rounded-xl bg-surface p-5 shadow-float animate-rise focus:outline-none">
        <h2 className="text-base">{title}</h2>
        {body && <p className="mt-1 text-ink-2">{body}</p>}
        {input && (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] text-ink-2">{input.label}</span>
            <textarea className="input" required={input.required} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" data-autofocus={input ? undefined : true} onClick={() => onDone(null)} className="btn-secondary">Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-primary'}>{action}</button>
        </div>
      </form>
    </div>
  );
}

// const ok = await confirm({ title, body, action, danger, input: { label, required } })
// Resolves to null when cancelled, to the typed text when `input` is set, and to true otherwise.
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const confirm = useCallback((options) => new Promise((resolve) => setRequest({ options, resolve })), []);
  const done = (answer) => {
    request.resolve(answer);
    setRequest(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && <Dialog {...request.options} onDone={done} />}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
