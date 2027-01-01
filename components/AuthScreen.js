import Brand from './Brand';
import LoginCards from './LoginCards';

// The page around signing in and choosing the first password.
export default function AuthScreen({ title, description, children, footer }) {
  return (
    <div className="min-h-screen bg-brand-dark lg:grid lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden min-h-screen flex-col overflow-hidden p-10 text-white lg:flex xl:p-12">
        <Brand dark />
        <div className="flex flex-1 flex-col items-center justify-center gap-10 py-8">
          <LoginCards />
          <p className="text-center text-[28px] font-medium leading-[1.2] tracking-tight xl:text-[32px]">Good work makes your card grow</p>
        </div>
        <p className="text-[13px] text-white/70">Instech Sol (Pvt) Ltd, Islamabad</p>
      </div>
      <div className="flex min-h-screen flex-col lg:bg-surface">
        <div className="px-6 py-8 text-white lg:hidden"><Brand dark /></div>
        <main className="flex flex-1 flex-col rounded-t-[24px] bg-surface px-6 py-10 sm:px-8 lg:justify-center lg:rounded-none">
          <div className="mx-auto w-full max-w-sm animate-rise">
            <h1 className="text-[32px] leading-10">{title}</h1>
            <p className="mt-2 text-base text-ink-2">{description}</p>
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-line pt-6 text-ink-2">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
