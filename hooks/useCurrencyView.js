'use client';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'instech_erp_currency_view';

export function useCurrencyView() {
  const [view, setViewState] = useState('dual');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (['dual', 'USD', 'PKR'].includes(saved)) setViewState(saved);
    const onStorage = () => {
      const latest = localStorage.getItem(STORAGE_KEY);
      if (['dual', 'USD', 'PKR'].includes(latest)) setViewState(latest);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('currency-view-changed', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('currency-view-changed', onStorage);
    };
  }, []);

  const setView = (next) => {
    if (!['dual', 'USD', 'PKR'].includes(next)) return;
    localStorage.setItem(STORAGE_KEY, next);
    setViewState(next);
    window.dispatchEvent(new Event('currency-view-changed'));
  };

  return { currencyView: view, setCurrencyView: setView };
}
