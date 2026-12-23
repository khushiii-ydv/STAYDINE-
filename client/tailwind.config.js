/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: 'rgb(var(--color-background-rgb) / <alpha-value>)',
          soft: '#FCF7EF',
        },
        terracotta: {
          DEFAULT: 'rgb(var(--color-primary-rgb) / <alpha-value>)',
          hover: 'rgb(var(--color-primary-hover-rgb) / <alpha-value>)',
          soft: '#F4DFD7',
        },
        espresso: {
          DEFAULT: 'rgb(var(--color-sidebar-rgb) / <alpha-value>)',
          muted: '#6E584D',
          light: '#8A7366',
        },
        beige: {
          DEFAULT: 'rgb(var(--color-surface-rgb) / <alpha-value>)',
          border: 'rgb(var(--color-border-rgb) / <alpha-value>)',
          soft: '#F4ECE2',
        },
        sage: {
          DEFAULT: 'rgb(var(--color-success-rgb) / <alpha-value>)',
          soft: '#E3EDE6',
        },
        status: {
          available: 'rgb(var(--color-success-rgb) / <alpha-value>)',
          occupied: '#B24C3D',
          reserved: '#4E6E8A',
          cleaning: '#B8812D',
          maintenance: '#6F6A66',
          cancelled: '#A34343',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"DM Serif Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(73, 53, 43, 0.06)',
        card: '0 4px 20px rgba(73, 53, 43, 0.08)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
    },
  },
  plugins: [],
};
