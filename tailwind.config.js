/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        spatial: {
          dark: '#050508',
          deeper: '#0a0a12',
          surface: '#11111a',
          glass: 'rgba(255, 255, 255, 0.06)',
          glassBorder: 'rgba(255, 255, 255, 0.12)',
          cyan: '#00f3ff',
          purple: '#bc13fe',
          neonCyan: '#00f3ff',
          neonPurple: '#bc13fe',
        },
      },
      borderColor: {
        spatial: 'rgba(255, 255, 255, 0.12)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      backdropBlur: {
        xs: '2px',
      },
      animation: {
        'spin-slow': 'spin 12s linear infinite',
        'pulse-neon': 'pulse-neon 2s ease-in-out infinite',
      },
      keyframes: {
        'pulse-neon': {
          '0%, 100%': {
            boxShadow: '0 0 10px rgba(0, 243, 255, 0.4), 0 0 20px rgba(188, 19, 254, 0.2)',
          },
          '50%': {
            boxShadow: '0 0 20px rgba(0, 243, 255, 0.8), 0 0 40px rgba(188, 19, 254, 0.6)',
          },
        },
      },
    },
  },
  plugins: [],
}