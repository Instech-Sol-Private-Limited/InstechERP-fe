// Which paper the text is written on. The company letterhead is only offered to those who may use it (`manages`),
// and `own` when the text came from a Word file with its own header and footer.
export default function PaperSelect({ value, list, onChange, disabled, manages, own }) {
  const main = list.find((l) => l.isDefault);
  if (!manages && !own) return null;
  const known = ['default', 'none', 'own'].includes(value) || list.some((l) => l._id === value);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-ink-2">{manages ? 'Letterhead' : 'Paper'}</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="input">
        {own && <option value="own">Header and footer of the file</option>}
        {manages && <option value="default">{main ? `Company letterhead (${main.name})` : 'Company letterhead (none uploaded yet)'}</option>}
        {list.filter((l) => !l.isDefault || l._id === value).map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}
        {!known && <option value={value}>An earlier letterhead</option>}
        <option value="none">Empty paper</option>
      </select>
    </label>
  );
}
