'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Tabs } from '../ui';
import BalanceSheet from './BalanceSheet';
import OwnerMoney from './OwnerMoney';
import PropertyList from './PropertyList';

const VIEWS = [['sheet', 'Balance sheet', BalanceSheet], ['property', 'Company property', PropertyList], ['owner', 'Owner money', OwnerMoney]];

export default function BalancePanel() {
  const router = useRouter();
  const view = useSearchParams().get('view');
  const [id, , View] = VIEWS.find(([key]) => key === view) || VIEWS[0];
  return (
    <>
      <Tabs className="mb-5" items={VIEWS.map(([key, label]) => [key, label])} value={id} onChange={(key) => router.push(`/accounts?tab=balance${key === 'sheet' ? '' : `&view=${key}`}`, { scroll: false })} />
      <View />
    </>
  );
}
