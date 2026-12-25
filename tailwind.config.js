/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Superfici console — RGB da variabili CSS per i 4 temi (index.css)
        ink: {
          950: 'rgb(var(--ink-950) / <alpha-value>)',
          900: 'rgb(var(--ink-900) / <alpha-value>)',
          850: 'rgb(var(--ink-850) / <alpha-value>)',
          800: 'rgb(var(--ink-800) / <alpha-value>)',
          750: 'rgb(var(--ink-750) / <alpha-value>)',
          700: 'rgb(var(--ink-700) / <alpha-value>)',
          600: 'rgb(var(--ink-600) / <alpha-value>)',
        },
        // Accento Deck A (ciano su carbon, oro su gold, ecc.)
        decka: {
          DEFAULT: 'rgb(var(--decka) / <alpha-value>)',
          soft: 'rgb(var(--decka-soft) / <alpha-value>)',
          deep: 'rgb(var(--decka-deep) / <alpha-value>)',
        },
        // Accento Deck B
        deckb: {
          DEFAULT: 'rgb(var(--deckb) / <alpha-value>)',
          amber: 'rgb(var(--deckb-amber) / <alpha-value>)',
          deep: 'rgb(var(--deckb-deep) / <alpha-value>)',
        },
        neon: {
          green: 'rgb(var(--neon-green) / <alpha-value>)',
          amber: 'rgb(var(--neon-amber) / <alpha-value>)',
          red: 'rgb(var(--neon-red) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Chakra Petch"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'deck-a': '0 0 24px -6px rgb(var(--decka) / 0.55)',
        'deck-b': '0 0 24px -6px rgb(var(--deckb) / 0.55)',
        pad: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 2px 6px rgba(0,0,0,0.5)',
      },
      keyframes: {
        spin: { to: { transform: 'rotate(360deg)' } },
        pulseglow: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        pulseglow: 'pulseglow 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
