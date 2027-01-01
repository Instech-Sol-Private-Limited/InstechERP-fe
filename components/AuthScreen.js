import Brand, { Mark } from './Brand';

export default function AuthScreen({ title, description, children, footer }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <div className="hidden flex-col justify-between overflow-hidden bg-brand-dark p-12 text-white lg:flex">
        <Brand dark />
        <div>
          <Mark dark className="h-auto w-64" />
          <p className="mt-14 max-w-md text-[40px] font-medium leading-[1.1] tracking-tight">Projects, money and people, in one place</p>
        </div>
        <p className="text-[13px] leading-5 text-white/70">Instech Sol (Pvt) Ltd<br />AI and software development company, Islamabad</p>
      </div>
      <main className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-sm animate-rise">
          <Brand className="mb-10 text-ink lg:hidden" />
          <h1 className="text-[30px] leading-9">{title}</h1>
          <p className="mt-1 text-ink-3">{description}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-ink-3">{footer}</p>
        </div>
      </main>
    </div>
  );
}
