'use client';

import { usePathname } from 'next/navigation';
import AppShell from './AppShell';

const OUTSIDE = ['/', '/login', '/register'];

// The menu and the top bar stay in place while the pages inside them change.
export default function Frame({ children }) {
  return OUTSIDE.includes(usePathname()) ? children : <AppShell>{children}</AppShell>;
}
