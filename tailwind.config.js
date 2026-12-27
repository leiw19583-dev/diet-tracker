/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--bg-canvas-rgb) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface-rgb) / <alpha-value>)',
        'surface-subtle': 'rgb(var(--bg-subtle-rgb) / <alpha-value>)',
        ink: 'rgb(var(--text-ink-rgb) / <alpha-value>)',
        muted: 'rgb(var(--text-muted-rgb) / <alpha-value>)',
        border: 'rgb(var(--border-line-rgb) / <alpha-value>)',
        avocado: 'rgb(var(--brand-avocado-rgb) / <alpha-value>)',
        'avocado-soft': 'rgb(var(--brand-avocado-soft-rgb) / <alpha-value>)',
        'egg-yolk': 'rgb(var(--brand-yolk-rgb) / <alpha-value>)',
        'egg-yolk-soft': 'rgb(var(--brand-yolk-soft-rgb) / <alpha-value>)',
        'macro-p': 'rgb(var(--macro-p-rgb) / <alpha-value>)',
        'macro-c': 'rgb(var(--macro-c-rgb) / <alpha-value>)',
        'macro-f': 'rgb(var(--macro-f-rgb) / <alpha-value>)',
        danger: 'rgb(var(--danger-rgb) / <alpha-value>)',
        'danger-soft': 'rgb(var(--danger-soft-rgb) / <alpha-value>)',
      },
      spacing: {
        4.5: '1.125rem',
      },
      height: {
        dvh: '100vh',
      },
      minHeight: {
        dvh: '100vh',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
      },
      brightness: {
        98: '.98',
      },
      fontFamily: {
        sans: ['"HarmonyOS Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"DIN Alternate"', '"Bahnschrift"', '"SF Pro Rounded"', 'ui-rounded', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
