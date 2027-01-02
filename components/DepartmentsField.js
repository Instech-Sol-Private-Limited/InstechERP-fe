// Who a message or a survey is for. Nothing chosen is everybody.
export default function DepartmentsField({ departments, chosen, onChange }) {
  const known = [...new Set([...departments, ...chosen])];
  const toggle = (d) => onChange(chosen.includes(d) ? chosen.filter((x) => x !== d) : [...chosen, d]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-ink-2">Departments</legend>
      <div className="flex flex-wrap gap-2">
        {known.map((d) => <label key={d} className="flex min-h-[40px] items-center gap-2 rounded-lg border border-line px-3"><input type="checkbox" checked={chosen.includes(d)} onChange={() => toggle(d)} /> {d}</label>)}
      </div>
      <p className="mt-1.5 text-[13px] text-ink-3">{chosen.length ? 'Only the departments you chose' : 'Nothing chosen: it is for everyone'}</p>
    </fieldset>
  );
}
