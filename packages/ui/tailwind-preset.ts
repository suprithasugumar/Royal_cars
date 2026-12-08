import type { Config } from 'tailwindcss';

/**
 * Shared Tailwind CSS preset for Royal Cars (/web & /admin).
 * Color tokens reference CSS custom properties defined in `@royal-cars/ui/styles.css`
 * Light theme is active by default on :root and dark theme activates via `.dark` class.
 */
const royalCarsPreset: Partial<Config> = {
  darkMode: 'class',
  theme: {
    screens: {
      xs: '0px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: 'rgb(var(--rc-primary) / <alpha-value>)',
          container: 'rgb(var(--rc-primary-container) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--rc-secondary) / <alpha-value>)',
          container: 'rgb(var(--rc-secondary-container) / <alpha-value>)',
        },
        tertiary: {
          DEFAULT: 'rgb(var(--rc-tertiary) / <alpha-value>)',
          container: 'rgb(var(--rc-tertiary-container) / <alpha-value>)',
        },
        surface: {
          DEFAULT: 'rgb(var(--rc-surface) / <alpha-value>)',
          container: 'rgb(var(--rc-surface-container) / <alpha-value>)',
          card: 'rgb(var(--rc-surface-card) / <alpha-value>)',
        },
        background: 'rgb(var(--rc-background) / <alpha-value>)',
        'on-surface': {
          DEFAULT: 'rgb(var(--rc-on-surface) / <alpha-value>)',
          variant: 'rgb(var(--rc-on-surface-variant) / <alpha-value>)',
        },
        'on-primary': 'rgb(var(--rc-on-primary) / <alpha-value>)',
        'on-secondary': 'rgb(var(--rc-on-secondary) / <alpha-value>)',
        'on-secondary-container': 'rgb(var(--rc-on-secondary-container) / <alpha-value>)',
        outline: {
          DEFAULT: 'rgb(var(--rc-outline) / <alpha-value>)',
          variant: 'rgb(var(--rc-outline-variant) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--rc-success) / <alpha-value>)',
          container: 'rgb(var(--rc-success-container) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--rc-warning) / <alpha-value>)',
          container: 'rgb(var(--rc-warning-container) / <alpha-value>)',
        },
        error: {
          DEFAULT: 'rgb(var(--rc-error) / <alpha-value>)',
          container: 'rgb(var(--rc-error-container) / <alpha-value>)',
        },
        'gold-accent': 'rgb(var(--rc-gold-accent) / <alpha-value>)',
        'gold-tint': 'rgb(var(--rc-gold-tint) / <alpha-value>)',
        'sold-badge': 'rgb(var(--rc-sold-badge) / <alpha-value>)',
        'inverse-primary': 'rgb(var(--rc-inverse-primary) / <alpha-value>)',
        whatsapp: 'rgb(var(--rc-whatsapp) / <alpha-value>)',
        'own-board': {
          bg: 'rgb(var(--rc-own-board-bg) / <alpha-value>)',
          fg: 'rgb(var(--rc-own-board-fg) / <alpha-value>)',
        },
        contacted: {
          bg: 'rgb(var(--rc-contacted-bg) / <alpha-value>)',
          fg: 'rgb(var(--rc-contacted-fg) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Red Hat Display"', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        'hero-fluid': ['clamp(1.75rem, 4vw + 1rem, 3.5rem)', { lineHeight: '1.12', letterSpacing: '-0.02em' }],
        'section-fluid': ['clamp(1.25rem, 1.5vw + 1rem, 2rem)', { lineHeight: '1.2', letterSpacing: '-0.015em' }],
        'body-fluid': ['clamp(0.9375rem, 0.2vw + 0.9rem, 1rem)', { lineHeight: '1.6' }],
      },
      borderRadius: {
        card: '12px',
        btn: '8px',
        input: '8px',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 32 70 / 0.04)',
        'card-hover': '0 4px 12px -2px rgb(0 32 70 / 0.08)',
        toast: '0 8px 24px -4px rgb(0 32 70 / 0.16)',
      },
      maxWidth: {
        app: '520px',
        web: '1280px',
        admin: '1440px',
      },
      aspectRatio: {
        car: '4 / 3',
      },
    },
  },
};

export default royalCarsPreset;
