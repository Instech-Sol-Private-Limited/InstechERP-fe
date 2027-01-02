'use client';

import { useRouter } from 'next/navigation';
import { Tabs } from '../ui';

// A cash box has no statement, so it has nothing to choose.
export function AccountTabs({ account, view }) {
  const router = useRouter();
  if (account.kind === 'cash') return null;
  const base = `/accounts?tab=bank&open=${account._id}`;
  return <Tabs value={view} onChange={(id) => router.push(id === 'statement' ? `${base}&view=statement` : base, { scroll: false })} items={[['movements', 'In the ERP'], ['statement', 'Statement check']]} label={account.name} />;
}
