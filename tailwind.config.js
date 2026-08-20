/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'sans-serif'],
      },
      colors: {
        // نظام ألوان Enterprise داكن (Slate/Indigo) بدل التدرج الفاتح القديم
        primary: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        emerald: {
          light: '#6ee7b7',
          DEFAULT: '#10b981',
          dark: '#059669',
        },
        mint: '#a7f3d0',
        forest: '#065f46',
        surface: {
          950: '#020617',
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155',
        },
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(2, 6, 23, 0.55)',
        'glass-lg': '0 20px 50px -10px rgba(2, 6, 23, 0.65)',
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.3)',
        'soft-lg': '0 10px 25px -3px rgba(0, 0, 0, 0.4)',
        'glow-emerald': '0 0 20px -2px rgba(16, 185, 129, 0.55), 0 0 4px 0 rgba(16, 185, 129, 0.4)',
        'glow-amber': '0 0 20px -2px rgba(245, 158, 11, 0.55), 0 0 4px 0 rgba(245, 158, 11, 0.4)',
        'glow-red': '0 0 20px -2px rgba(239, 68, 68, 0.6), 0 0 4px 0 rgba(239, 68, 68, 0.45)',
        'glow-indigo': '0 0 25px -4px rgba(99, 102, 241, 0.55)',
      },
      animation: {
        'slide-up': 'slideUp 0.3s ease-out',
        'fade-in': 'fadeIn 0.5s ease-out',
        'pulse-soft': 'pulseSoft 2s infinite',
        'bounce-in': 'bounceIn 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'orb-float-1': 'orbFloat1 18s ease-in-out infinite',
        'orb-float-2': 'orbFloat2 22s ease-in-out infinite',
        'orb-float-3': 'orbFloat3 26s ease-in-out infinite',
        'glow-pulse': 'glowPulse 2.4s ease-in-out infinite',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        bounceIn: {
          '0%': { transform: 'scale(0.3)', opacity: '0' },
          '50%': { transform: 'scale(1.05)' },
          '70%': { transform: 'scale(0.9)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        orbFloat1: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(40px, -30px) scale(1.15)' },
        },
        orbFloat2: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(-50px, 40px) scale(1.1)' },
        },
        orbFloat3: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(30px, 30px) scale(0.9)' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
