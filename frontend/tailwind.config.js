/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-system', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#050914',
          900: '#081126',
          800: '#0b1730',
          700: '#12234a',
        },
        accent: {
          blue: '#2563eb',
          cyan: '#06b6d4',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(56,189,248,.25), 0 18px 50px -12px rgba(37,99,235,.45)',
        card: '0 20px 50px -20px rgba(2,8,23,.55)',
      },
      animation: {
        'fade-up': 'fadeUp .6s ease both',
        'fade-in': 'fadeIn .5s ease both',
        float: 'float 7s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2.4s ease-out infinite',
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseRing: {
          '0%': { boxShadow: '0 0 0 0 rgba(56,189,248,.35)' },
          '100%': { boxShadow: '0 0 0 18px rgba(56,189,248,0)' },
        },
      },
    },
  },
  plugins: [],
};
