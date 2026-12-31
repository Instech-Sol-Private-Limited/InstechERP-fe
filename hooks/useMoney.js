'use client';

import { DEFAULT_USD_TO_PKR, displayMoney, moneyParts, toPKR, toUSD } from '../lib/currency';
import { useCurrencyView } from './useCurrencyView';

// Money in the currency the person chose. With both on, the original amount leads and the other
// currency sits below it, so a figure never wraps in the middle.
export function useMoney(rate = DEFAULT_USD_TO_PKR) {
  const { currencyView: view } = useCurrencyView();
  const show = (amount, currency = 'PKR', { round = false } = {}) => {
    const [main, other] = moneyParts(amount, currency, rate, view, round);
    return (
      <span className="inline-block">
        <span className="block whitespace-nowrap">{main}</span>
        {other && <span className="block whitespace-nowrap text-[13px] font-normal leading-5 text-ink-3">{other}</span>}
      </span>
    );
  };
  return {
    view,
    show,
    text: (amount, currency = 'PKR') => displayMoney(amount, currency, rate, view),
    short: (amount, currency = 'PKR') => moneyParts(amount, currency, rate, view, true)[0],
    // For chart axes: $4K or Rs 1.2M.
    axis: (amount, currency = 'PKR') => {
      const shown = ['own', 'dual'].includes(view) ? currency : view;
      const value = shown === 'PKR' ? toPKR(amount, currency, rate) : toUSD(amount, currency, rate);
      return `${shown === 'PKR' ? 'Rs ' : '$'}${value.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 })}`;
    },
  };
}
