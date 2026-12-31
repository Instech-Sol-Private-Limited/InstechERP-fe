// Instech Sol's own mark, drawn after the logo on instechsol.com. `dark` is for dark backgrounds, `plain` in one colour.
export const Mark = ({ dark, plain, className = 'h-6' }) => {
  const line = dark || plain ? 'currentColor' : '#4B2E82';
  const dot = plain ? 'currentColor' : dark ? '#6FE3B1' : '#40BA93';
  return (
    <svg viewBox="18 25 776 529" className={className} aria-hidden="true">
      <path d="M74.5 228V331a165.5 166 0 0 0 331 0V247a166 166 0 0 1 332 0V276" fill="none" stroke={line} strokeWidth="112" strokeLinecap="round" />
      <path d="M571.5 245V497" stroke={dot} strokeWidth="112" strokeLinecap="round" />
      <circle cx="74.5" cy="81" r="56" fill={dot} />
    </svg>
  );
};

export default function Brand({ dark, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <Mark dark={dark} className="h-6 w-auto" />
      <span className="text-lg font-semibold leading-none tracking-tight">Instech ERP</span>
    </span>
  );
}
