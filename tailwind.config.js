/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}', './lib/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      // The Instech website's ink, paper and green. Colours are named for their job,
      // so a page never picks its own shade.
      colors: {
        canvas: '#F7F6F3',
        surface: '#FFFFFF',
        ink: { DEFAULT: '#15171B', 2: '#454950', 3: '#666B73' },
        paper: '#F2EFE9',
        line: { DEFAULT: '#E7E4DD', 2: '#D3CFC5' },
        brand: { DEFAULT: '#11734F', dark: '#0D5A3E', bright: '#1FA97A', light: '#5FD3A6', tint: '#E6F2EC' },
        warn: { DEFAULT: '#855408', tint: '#FBF0DA' },
        bad: { DEFAULT: '#A33325', tint: '#FBEAE6' },
        info: { DEFAULT: '#3B548B', tint: '#E9EDF6' },
      },
      boxShadow: {
        card: '0 1px 2px rgba(21,23,27,.04)',
        float: '0 12px 40px rgba(21,23,27,.16)',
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
