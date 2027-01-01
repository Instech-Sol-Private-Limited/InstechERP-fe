'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowRight, Check } from 'lucide-react';
import { founderAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { Card } from '../ui';

// The first steps in a new or emptied ERP. The backend ticks them off and sends nothing once all are done.
export default function Setup({ steps, onHidden }) {
  const confirm = useConfirm();
  const [all, setAll] = useState(false);
  const done = steps.filter((s) => s.done).length;
  const open = steps.filter((s) => !s.done);
  const hide = async () => {
    if (!(await confirm({ title: 'Put this list away?', body: 'It does not come back. Everything on it can still be done from the menu.', action: 'Put away', danger: false }))) return;
    try {
      await founderAPI.hideSetup();
      onHidden();
    } catch (err) {
      toast.error(errorText(err, 'Could not put the list away'));
    }
  };
  return (
    <Card title="Set up the ERP" description={`${done} of ${steps.length} done. Each step ticks itself off`} action={<button type="button" onClick={hide} className="btn-quiet btn-sm">Put away</button>} flush>
      <ol className="divide-y divide-line">
        {(all ? steps : open).map((s) => (
          <li key={s.key} className={`relative flex items-center gap-3.5 px-5 py-3 ${s.done ? '' : 'transition-colors hover:bg-canvas'}`}>
            <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] ${s.done ? 'bg-brand text-white' : 'border border-line-2'}`}>{s.done && <Check size={14} strokeWidth={2.5} />}</span>
            <div className="min-w-0 flex-1">
              {s.done ? <p className="text-ink-3">{s.label}<span className="sr-only">, done</span></p> : <><Link href={s.href} className="stretch font-medium">{s.label}</Link>{s.detail && <p className="text-[13px] text-ink-3">{s.detail}</p>}</>}
            </div>
            {!s.done && <ArrowRight size={16} strokeWidth={1.5} className="shrink-0 text-brand" aria-hidden="true" />}
          </li>
        ))}
      </ol>
      {done > 0 && <div className="border-t border-line px-5 py-3"><button type="button" onClick={() => setAll(!all)} className="link text-[13px]">{all ? 'Hide what is done' : `Show the ${done} done`}</button></div>}
    </Card>
  );
}
