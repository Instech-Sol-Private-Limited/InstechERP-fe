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
      fontWeight: { normal: '500', medium: '600', semibold: '700' },
      fontSize: { sm: ['14px', '1.55'] },
      // Colours are named for their job, so a page never picks its own shade.
      colors: {
        canvas: '#F4F6F5',
        surface: '#FFFFFF',
        ink: { DEFAULT: '#15171B', 2: '#454950', 3: '#5F646D' },
        paper: '#FFFFFF',
        line: { DEFAULT: '#E4E8E6', 2: '#CDD3D0' },
        brand: { DEFAULT: '#0F6B47', dark: '#0B3D2B', bright: '#1FA97A', light: '#6FE3B1', tint: '#E6F4ED' },
        warn: { DEFAULT: '#80500A', tint: '#FBF0DA' },
        bad: { DEFAULT: '#A9301F', tint: '#FBEAE6' },
        info: { DEFAULT: '#2F56A6', tint: '#E9EDF6' },
      },
      borderRadius: { md: '6px', lg: '9px', xl: '14px' },
      boxShadow: {
        card: '0 1px 2px rgba(11,26,20,.05)',
        lift: '0 1px 2px rgba(11,26,20,.06), 0 10px 24px -14px rgba(11,26,20,.28)',
        float: '0 0 0 1px rgba(11,26,20,.06), 0 16px 40px rgba(11,26,20,.16)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.7,.2,1)' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        drawer: { from: { transform: 'translateX(24px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-out': { to: { opacity: '0' } },
        'drawer-out': { to: { transform: 'translateX(32px)', opacity: '0' } },
      },
      animation: {
        rise: 'rise .24s cubic-bezier(.2,.7,.2,1)',
        drawer: 'drawer .22s cubic-bezier(.2,.7,.2,1)',
        fade: 'fade .16s ease-out',
        'fade-out': 'fade-out .16s ease-in forwards',
        'drawer-out': 'drawer-out .16s ease-in forwards',
        // A page that loads at once never flashes its grey shapes.
        grow: 'grow .8s cubic-bezier(.2,.7,.2,1) both',
        pop: 'pop .5s cubic-bezier(.2,.7,.2,1) both',
        late: 'fade .2s ease-out .15s both',
      },
    },
  },
  plugins: [],
};
