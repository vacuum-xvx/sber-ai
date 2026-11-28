/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sber: {
          50: '#F0FDF4',
          100: '#EAF7EE',
          200: '#C7EDD2',
          300: '#8FE0A5',
          400: '#4DD076',
          500: '#21A038', // Brand Green
          600: '#18862D',
          700: '#156B26',
          800: '#145522',
          900: '#12461D',
          darkBg: '#0C1014',
          darkCard: '#161B22',
          darkBorder: '#262C36',
          darkText: '#E6EDF3',
          darkMuted: '#8C95A0',
          mint: '#00C48C',
          cyan: '#0284C7',
          yellow: '#FFB800',
        },
      },
      fontFamily: {
        sans: [
          'SB Sans Text',
          'Golos Text',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        display: [
          'SB Sans Display',
          'Manrope',
          'Plus Jakarta Sans',
          'sans-serif',
        ],
      },
      borderRadius: {
        'sber-sm': '8px',
        'sber-md': '12px',
        'sber-lg': '16px',
        'sber-xl': '24px',
      },
      boxShadow: {
        'sber-soft': '0 2px 10px rgba(0, 0, 0, 0.04), 0 1px 3px rgba(0, 0, 0, 0.02)',
        'sber-card': '0 8px 30px rgba(0, 0, 0, 0.06)',
        'sber-glow': '0 0 25px -4px rgba(33, 160, 56, 0.35)',
      },
    },
  },
  plugins: [],
};
