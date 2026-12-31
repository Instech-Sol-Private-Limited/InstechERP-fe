// Which paper the text is written on.
export default function PaperSelect({ value, list, onChange, disabled }) {
  const main = list.find((l) => l.isDefault);
  const known = ['default', 'none'].includes(value) || list.some((l) => l._id === value);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-ink-2">Letterhead</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="input">
        <option value="default">{main ? `Company letterhead (${main.name})` : 'Company letterhead (none uploaded yet)'}</option>
        {list.filter((l) => !l.isDefault || l._id === value).map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}
        {!known && <option value={value}>An earlier letterhead</option>}
        <option value="none">Empty paper</option>
      </select>
    </label>
  );
}
