'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const look = (e) => setCaps(!!e.getModifierState?.('CapsLock'));
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className="block">
      <span className="relative block">
        <input type={shown ? 'text' : 'password'} className="input pr-11" onKeyDown={look} onKeyUp={look} onBlur={() => setCaps(false)} {...props} />
        <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown((s) => !s)} className="absolute right-0 top-0 flex h-full w-11 items-center justify-center rounded-lg text-ink-3 transition-colors hover:text-ink">
          <Icon size={16} strokeWidth={1.5} />
        </button>
      </span>
      {caps && <span role="status" className="mt-1.5 block text-[13px] text-warn">Caps Lock is on</span>}
    </span>
  );
}
