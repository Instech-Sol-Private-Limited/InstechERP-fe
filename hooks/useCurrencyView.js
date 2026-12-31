'use client';
import { useEffect, useState } from 'react';

// `own` shows every amount in the currency it was entered in.
const VIEWS = ['own', 'dual', 'USD', 'PKR'];
const STORAGE_KEY = 'instech_erp_currency_view';

export function useCurrencyView() {
  const [view, setViewState] = useState('own');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (VIEWS.includes(saved)) setViewState(saved);
    const onStorage = () => {
      const latest = localStorage.getItem(STORAGE_KEY);
      if (VIEWS.includes(latest)) setViewState(latest);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('currency-view-changed', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('currency-view-changed', onStorage);
    };
  }, []);

  const setView = (next) => {
    if (!VIEWS.includes(next)) return;
    localStorage.setItem(STORAGE_KEY, next);
    setViewState(next);
    window.dispatchEvent(new Event('currency-view-changed'));
  };

  return { currencyView: view, setCurrencyView: setView };
}
