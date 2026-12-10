/** @type {import('tailwindcss').Config} */
module.exports = {
  // The CRM is dark by default; html.dark is set before paint in _document.jsx
  // and toggled from the header (components/UiContext.jsx).
  darkMode: 'class',
  content: [
    './pages/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: '#0099FF',
        ink: {
          950: '#07090e', // page
          900: '#090c13', // sidebar
          850: '#0b0f17', // sheets
          800: '#0c1018', // cards
        },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      keyframes: {
        'beam-spin': { to: { transform: 'rotate(360deg)' } },
        'shimmer-sweep': {
          '0%': { transform: 'translateX(-120%) skewX(-18deg)' },
          '100%': { transform: 'translateX(240%) skewX(-18deg)' },
        },
        'snow-fall': {
          '0%': { transform: 'translateY(-10px) translateX(0)', opacity: '0' },
          '15%': { opacity: '0.85' },
          '85%': { opacity: '0.85' },
          '100%': { transform: 'translateY(170px) translateX(12px)', opacity: '0' },
        },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop-in': {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        'slide-in-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        // bell shake, then rest (token page: "You're next" / "It's your turn")
        wiggle: {
          '0%, 50%, 100%': { transform: 'rotate(0deg)' },
          '5%, 15%, 25%': { transform: 'rotate(-14deg)' },
          '10%, 20%, 30%': { transform: 'rotate(14deg)' },
          '35%': { transform: 'rotate(-6deg)' },
          '40%': { transform: 'rotate(6deg)' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(14px) scale(0.96)', filter: 'blur(6px)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
        },
        'queue-hop': {
          '0%, 100%': { transform: 'translateY(0)', opacity: '0.55' },
          '50%': { transform: 'translateY(-3px)', opacity: '1' },
        },
      },
      animation: {
        'beam-spin': 'beam-spin 5.5s linear infinite',
        'shimmer-sweep': 'shimmer-sweep 2.8s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        'snow-fall': 'snow-fall linear infinite',
        'fade-in': 'fade-in 160ms ease-out',
        'pop-in': 'pop-in 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-left': 'slide-in-left 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-right': 'slide-in-right 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slide-up 260ms cubic-bezier(0.16, 1, 0.3, 1)',
        wiggle: 'wiggle 2.4s ease-in-out infinite',
        'rise-in': 'rise-in 600ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'queue-hop': 'queue-hop 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
