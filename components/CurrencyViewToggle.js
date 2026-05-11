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
    <div className={`inline-flex items-center gap-1 rounded-2xl border border-erp-line bg-erp-panel p-1 shadow-sm ${compact ? '' : 'px-1'}`} title="Currency display view">
      {!compact && <DollarSign size={15} className="ml-2 text-erp-muted" />}
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => setCurrencyView(item.id)}
          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all duration-200 ${
            currencyView === item.id 
              ? 'bg-erp-button text-erp-bg shadow-sm' 
              : 'text-erp-muted hover:text-erp-ink'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}