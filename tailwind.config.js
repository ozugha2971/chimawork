/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#050505',
          800: '#0A0A0A',
          700: '#141414',
          600: '#1E1E1E',
          500: '#2A2A2A',
          400: '#3A3A3A',
          300: '#A0A0A0',
          200: '#D0D0D0',
          100: '#F0F0F0',
        },
        gold: {
          50: '#FFF9E5',
          100: '#FFF1C2',
          200: '#FFE58A',
          300: '#F0B429',
          400: '#D4A017',
          500: '#B8860B',
          600: '#966B00',
          700: '#6B4F00',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      boxShadow: {
        gold: '0 4px 20px -2px rgba(240, 180, 41, 0.25)',
        'gold-sm': '0 2px 8px -2px rgba(240, 180, 41, 0.3)',
        'gold-lg': '0 8px 30px -4px rgba(240, 180, 41, 0.4)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideInRight: { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(0)' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};
