// Numbers of a department, as [{ label, value, late }].
export default function Figures({ rows }) {
  return (
    <dl className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
      {rows.map((f) => (
        <div key={f.label} className="flex justify-between gap-3">
          <dt className="text-ink-2">{f.label}</dt>
          <dd className={`font-medium ${f.late ? 'text-bad' : ''}`}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
