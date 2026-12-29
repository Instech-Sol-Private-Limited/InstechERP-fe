'use client';

import { useCurrencyView } from '../hooks/useCurrencyView';
import { Segmented } from './ui';

const ITEMS = [['dual', 'Both'], ['USD', 'USD'], ['PKR', 'PKR']];

export default function CurrencyViewToggle() {
  const { currencyView, setCurrencyView } = useCurrencyView();
  return (
    <>
      <div className="hidden sm:block"><Segmented label="Show money in" value={currencyView} onChange={setCurrencyView} items={ITEMS} /></div>
      <select aria-label="Show money in" value={currencyView} onChange={(e) => setCurrencyView(e.target.value)} className="input w-[84px] px-2 pr-7 !bg-[position:right_8px_center] sm:hidden">
        {ITEMS.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </>
  );
}
