import SidePanel from '../SidePanel';

// A record that can only be read. `rows`: [label, value], empty ones stay away.
export default function RecordView({ title, note, rows, onClose }) {
  return (
    <SidePanel title={title} onClose={onClose}>
      {note && <p className="mb-5 rounded-lg bg-canvas px-4 py-3 text-ink-2">{note}</p>}
      <dl className="divide-y divide-line">
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[130px_1fr] gap-4 py-2.5"><dt className="text-ink-3">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>
        ))}
      </dl>
    </SidePanel>
  );
}
