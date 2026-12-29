'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className="relative block">
      <input type={shown ? 'text' : 'password'} className="input pr-11" {...props} />
      <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown((s) => !s)} className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 transition-colors hover:text-ink">
        <Icon size={16} strokeWidth={1.5} />
      </button>
    </span>
  );
}
