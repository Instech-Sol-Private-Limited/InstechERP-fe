'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useAi } from '../hooks/useAi';
import { openAskAi, pageText } from '../lib/ai';
import { useDialog } from './useDialog';

// Lets something slide away before it is gone: [closing, leave].
export function useLeave(onClose) {
  const [closing, setClosing] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const leave = useCallback(() => {
    setClosing(true);
    timer.current = setTimeout(onClose, 160);
  }, [onClose]);
  return [closing, leave];
}

// A record next to the list it was opened from. `footer` stays in view; it can be a function of `leave`. `canClose` is asked before
// somebody closes it, for a panel with work in it.
export default function SidePanel({ title, label, children, footer, canClose, onClose }) {
  const [closing, leave] = useLeave(onClose);
  const close = async () => { if (!canClose || (await canClose())) leave(); };
  const ref = useDialog(close);
  const id = useId();
  const ai = useAi();
  const ask = () => openAskAi({ title: label || document.getElementById(id)?.innerText.split('\n')[0] || '', text: pageText(ref.current) });
  return (
    <div className={`fixed inset-0 z-50 flex justify-end bg-ink/30 ${closing ? 'animate-fade-out' : 'animate-fade'}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <section ref={ref} role="dialog" aria-modal="true" aria-label={label} aria-labelledby={label ? undefined : id} tabIndex={-1} className={`flex h-full w-full max-w-[540px] flex-col bg-surface shadow-float focus:outline-none ${closing ? 'animate-drawer-out' : 'animate-drawer'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div id={id} className="min-w-0 flex-1">{typeof title === 'string' ? <h2 className="text-lg font-semibold leading-7">{title}</h2> : title}</div>
          <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-1">
            {ai?.ask && <button type="button" onClick={ask} className="btn-quiet btn-sm text-brand"><Sparkles size={15} strokeWidth={1.75} /> Ask AI</button>}
            <button type="button" aria-label="Close" onClick={close} className="btn-icon"><X size={18} strokeWidth={1.75} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{typeof footer === 'function' ? footer(leave) : footer}</div>}
      </section>
    </div>
  );
}
