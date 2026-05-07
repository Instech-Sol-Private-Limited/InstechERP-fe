'use client';
import { DollarSign } from 'lucide-react';
import { useCurrencyView } from '../hooks/useCurrencyView';

export default function CurrencyViewToggle({ compact = false }) {
  const { currencyView, setCurrencyView } = useCurrencyView();
  const items = [
    { id: 'dual', label: 'USD + PKR' },
    { id: 'USD', label: 'USD' },
    { id: 'PKR', label: 'PKR' },
  ];
  return (
    <div className={`inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm ${compact ? '' : 'px-1'}`} title="Currency display view">
      {!compact && <DollarSign size={15} className="ml-2 text-slate-400" />}
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => setCurrencyView(item.id)}
          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${currencyView === item.id ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-950'}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
