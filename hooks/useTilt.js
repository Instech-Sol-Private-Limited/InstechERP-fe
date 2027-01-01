'use client';

import { useMemo, useRef } from 'react';

// Lets a card lean towards the pointer. It writes to the element itself, so nothing is drawn again by React.
export function useTilt() {
  const ref = useRef(null);
  const handlers = useMemo(() => {
    const leave = () => {
      const el = ref.current;
      if (!el) return;
      el.classList.remove('held');
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };
    return {
      onPointerMove: (e) => {
        const el = ref.current;
        const box = el.getBoundingClientRect();
        const part = (at, from, size) => Math.max(-1, Math.min(1, ((at - from) / size) * 2 - 1)).toFixed(3);
        el.classList.add('held');
        el.style.setProperty('--mx', part(e.clientX, box.left, box.width));
        el.style.setProperty('--my', part(e.clientY, box.top, box.height));
      },
      onPointerLeave: leave,
      onPointerCancel: leave,
    };
  }, []);
  return [ref, handlers];
}
