'use client';

import { useCurrencyView } from '../hooks/useCurrencyView';
import { Segmented } from './ui';

const ITEMS = [['own', 'As entered'], ['dual', 'Both'], ['USD', 'USD'], ['PKR', 'PKR']];

export default function CurrencyViewToggle() {
  const { currencyView, setCurrencyView } = useCurrencyView();
  return <Segmented label="Show money in" value={currencyView} onChange={setCurrencyView} items={ITEMS} />;
}
