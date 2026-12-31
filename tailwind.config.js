/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}', './lib/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      // Plus Jakarta Sans reads best a little heavier than most fonts.
      fontWeight: { normal: '500', medium: '650', semibold: '700' },
      fontSize: { sm: ['15px', '1.5'] },
      // Colours are named for their job, so a page never picks its own shade.
      // `dept` is the colour of the open department (lib/nav.js); AppShell sets it.
      colors: {
        canvas: '#F4F5F6',
        surface: '#FFFFFF',
        ink: { DEFAULT: '#15171B', 2: '#454950', 3: '#5F646D' },
        paper: '#FFFFFF',
        line: { DEFAULT: '#E3E5E8', 2: '#C9CDD3' },
        dept: { DEFAULT: 'var(--dept)', tint: 'var(--dept-tint)' },
        brand: { DEFAULT: '#0F6B47', dark: '#0F5138', bright: '#1FA97A', light: '#6FE3B1', tint: '#DDF0E6' },
        warn: { DEFAULT: '#80500A', tint: '#FBF0DA' },
        bad: { DEFAULT: '#A9301F', tint: '#FBEAE6' },
        info: { DEFAULT: '#2F56A6', tint: '#E9EDF6' },
      },
      borderRadius: { md: '8px', lg: '11px', xl: '16px' },
      boxShadow: {
        card: '0 1px 4px rgba(11,26,20,.12)',
        float: '0 14px 44px rgba(11,26,20,.18)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.7,.2,1)' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        drawer: { from: { transform: 'translateX(24px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        rise: 'rise .24s cubic-bezier(.2,.7,.2,1)',
        drawer: 'drawer .22s cubic-bezier(.2,.7,.2,1)',
        fade: 'fade .16s ease-out',
        // A page that loads at once never flashes its grey shapes.
        late: 'fade .2s ease-out .15s both',
      },
    },
  },
  plugins: [],
};
