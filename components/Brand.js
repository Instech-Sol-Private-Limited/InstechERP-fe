// The mark alone, for places without room for the name.
export const Mark = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M6 5h11v4h-3v14h3v4H6v-4h3V9H6z" fill="currentColor" />
    <rect x="20" y="19" width="8" height="8" rx="2" fill="#1FA97A" />
  </svg>
);

export default function Brand({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark className="h-8 w-8" />
      <span className="text-lg font-semibold leading-none tracking-tight">Instech ERP</span>
    </span>
  );
}
