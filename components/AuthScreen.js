import Brand from './Brand';

// Rows of the logo's square, stacked like a year of steady months.
const HEIGHTS = [2, 3, 3, 5, 4, 6, 7, 6, 8, 9];
const LIT = { 3: [5], 5: [2, 6], 6: [4], 8: [8, 5, 1], 9: [9, 7, 4] };

function BlockField() {
  return (
    <svg viewBox="0 0 400 360" className="w-full" aria-hidden="true">
      {HEIGHTS.flatMap((height, x) =>
        Array.from({ length: height }, (_, y) => (
          <rect key={`${x}-${y}`} x={x * 40 + 2} y={360 - (y + 1) * 40 + 2} width="36" height="36" rx="8" fill={LIT[x]?.includes(y + 1) ? (y + 1 === height ? '#5FD3A6' : '#1FA97A') : '#F2EFE9'} fillOpacity={LIT[x]?.includes(y + 1) ? 1 : 0.05 + y * 0.012} />
        )),
      )}
    </svg>
  );
}

export default function AuthScreen({ title, description, children, footer }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <div className="hidden flex-col justify-between overflow-hidden bg-ink p-12 text-paper lg:flex">
        <Brand />
        <div>
          <p className="max-w-md font-display text-[40px] leading-[1.1] tracking-tight">Projects, money and people, in one place</p>
          <div className="mt-12 max-w-xl"><BlockField /></div>
        </div>
      </div>
      <main className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-sm animate-rise">
          <Brand className="mb-10 text-ink lg:hidden" />
          <h1 className="font-display text-[28px] font-normal leading-9 tracking-tight">{title}</h1>
          <p className="mt-1 text-ink-3">{description}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-ink-3">{footer}</p>
        </div>
      </main>
    </div>
  );
}
