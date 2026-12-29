import { Person } from './ui';

export default function ManagerPicker({ managers, value, onChange, disabled = false }) {
  if (!managers.length) return <p className="text-ink-3">No project managers yet. The Super Admin adds them under Accounts.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {managers.map((m) => {
        const checked = value.includes(m._id);
        return (
          <label key={m._id} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${checked ? 'border-brand bg-brand-tint/50' : 'border-line'} ${disabled ? '' : 'cursor-pointer hover:border-ink-3'}`}>
            <input type="checkbox" className="h-4 w-4 shrink-0" checked={checked} disabled={disabled} onChange={() => onChange(checked ? value.filter((id) => id !== m._id) : [...value, m._id])} />
            <Person name={m.name} detail={m.email} />
          </label>
        );
      })}
    </div>
  );
}
