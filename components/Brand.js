export default function Brand({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <path d="M6 5h11v4h-3v14h3v4H6v-4h3V9H6z" fill="currentColor" />
        <rect x="20" y="19" width="8" height="8" rx="2" fill="#1FA97A" />
      </svg>
      <span className="font-display text-lg leading-none tracking-tight">Instech ERP</span>
    </span>
  );
}
