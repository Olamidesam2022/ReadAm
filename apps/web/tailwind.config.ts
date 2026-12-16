import type { Config } from 'tailwindcss';

// Scales are set on theme (not extend) to REPLACE Tailwind defaults, so no blue, purple or gradient utilities exist.
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: '#FFFFFF',
      primary: {
        DEFAULT: '#1F5C3F',
        hover: '#184A32',
        pressed: '#123826',
      },
      canvas: '#FAF8F4',
      surface: '#FFFFFF',
      sand: '#F3F0E9',
      ink: '#1E2420',
      muted: '#6B6F68',
      line: {
        DEFAULT: '#E3DFD6',
        strong: '#A9A69D',
      },
      high: { fg: '#B3261E', bg: '#FBE9E7' },
      medium: { fg: '#9A5B00', bg: '#FFF1D6' },
      low: { fg: '#4A4F49', bg: '#EEF0EC' },
      success: { fg: '#1F5C3F', bg: '#E6F0EA' },
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      xs: ['0.75rem', { lineHeight: '1rem' }],
      sm: ['0.875rem', { lineHeight: '1.25rem' }],
      // Body text on the results pages: a step below base, so long results fit better on a phone.
      md: ['0.9375rem', { lineHeight: '1.375rem' }],
      base: ['1rem', { lineHeight: '1.5rem' }],
      lg: ['1.25rem', { lineHeight: '1.75rem' }],
      xl: ['1.5rem', { lineHeight: '2rem' }],
      '2xl': ['2rem', { lineHeight: '2.5rem' }],
    },
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
    },
    borderRadius: {
      none: '0',
      sm: '4px',
      DEFAULT: '8px',
      card: '12px',
      full: '9999px',
    },
    boxShadow: {
      none: 'none',
      bar: '0 -1px 6px 0 rgb(30 36 32 / 0.06)',
    },
    ringColor: {
      DEFAULT: '#1F5C3F',
      primary: '#1F5C3F',
    },
    extend: {
      maxWidth: {
        upload: '45rem',
        results: '72rem',
      },
      minHeight: {
        touch: '2.75rem',
      },
      minWidth: {
        touch: '2.75rem',
      },
    },
  },
  corePlugins: {
    backgroundImage: false,
    gradientColorStops: false,
    blur: false,
    backdropBlur: false,
    backdropFilter: false,
    dropShadow: false,
  },
  plugins: [],
};

export default config;
