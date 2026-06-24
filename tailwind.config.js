/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dae6ff',
          200: '#bdd2ff',
          300: '#90b4ff',
          400: '#5d8bff',
          500: '#3b65ff',
          600: '#2442f5',
          700: '#1c32e1',
          800: '#1d2bb6',
          900: '#1e2b8f',
        },
        accent: {
          400: '#22d3ee',
          500: '#06b6d4',
          600: '#0891b2',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(59,101,255,0.08), 0 12px 40px -12px rgba(59,101,255,0.35)',
        soft: '0 1px 2px rgba(16,24,40,0.04), 0 8px 24px -12px rgba(16,24,40,0.12)',
      },
      backgroundImage: {
        'mesh': 'radial-gradient(at 0% 0%, rgba(59,101,255,0.12) 0px, transparent 50%), radial-gradient(at 100% 0%, rgba(34,211,238,0.10) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(99,102,241,0.10) 0px, transparent 50%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop': {
          '0%': { transform: 'scale(0.96)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out',
        'pop': 'pop 0.18s ease-out',
      },
    },
  },
  plugins: [],
}
