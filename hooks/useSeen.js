'use client';

import { useEffect, useState } from 'react';

// Whether an element is on the screen. With `once` it stays true after the first time.
export function useSeen(ref, once) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || (once && seen)) return undefined;
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: once ? '300px' : '0px' });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref, once, once && seen]); // eslint-disable-line react-hooks/exhaustive-deps
  return seen;
}
