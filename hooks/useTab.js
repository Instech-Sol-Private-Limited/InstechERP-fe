'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// The open section lives in the address, so refresh, back and shared links all return to it.
export function useTab(allowed, fallback) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const wanted = params.get('tab');
  const tab = allowed.includes(wanted) ? wanted : fallback;
  return [tab, (id) => router.push(`${pathname}?tab=${id}`, { scroll: false })];
}

// Links such as "Add expense" in the search open the form straight away with ?add=1.
export function useAddParam(openForm, enabled = true) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const wanted = params.get('add') === '1' && enabled;
  useEffect(() => {
    if (!wanted) return;
    openForm();
    const rest = new URLSearchParams(params);
    rest.delete('add');
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps
}
