/** @type {import('tailwindcss').Config} */

/**
 * Los colores del tema viven en variables CSS (ver src/index.css) para poder
 * cambiar entre oscuro, claro y cozy sin tocar los componentes.
 */
const palette = (name, shades) =>
  Object.fromEntries(
    shades.map((shade) => [shade, `rgb(var(--color-${name}-${shade}) / <alpha-value>)`]),
  );

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: palette('brand', [200, 300, 400, 500, 600, 700]),
        surface: palette('surface', [500, 600, 700, 800, 850, 900, 950]),
        zinc: palette('zinc', [100, 200, 300, 400, 500, 600]),
        amber: palette('amber', [100, 200, 300, 400, 500]),
        emerald: palette('emerald', [100, 200, 300, 400, 500]),
        rose: palette('rose', [100, 200, 300, 400, 500]),
        sky: palette('sky', [200, 400, 500]),
        fuchsia: palette('fuchsia', [200, 400, 500]),
        blue: palette('blue', [200, 400, 500]),
        indigo: palette('indigo', [400, 600]),
        line: 'rgb(var(--color-line) / <alpha-value>)',
        overlay: 'rgb(var(--color-overlay) / <alpha-value>)',
      },
      boxShadow: {
        glow: '0 0 40px -10px rgb(var(--color-glow) / 0.55)',
        card: '0 18px 40px -24px rgb(var(--color-shadow) / 0.55)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'sheet-up': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        pop: {
          '0%': { transform: 'scale(0.85)' },
          '60%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 180ms ease-out both',
        'fade-up': 'fade-up 220ms ease-out both',
        'slide-in': 'slide-in 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'sheet-up': 'sheet-up 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        pop: 'pop 220ms ease-out',
      },
    },
  },
  plugins: [],
};
