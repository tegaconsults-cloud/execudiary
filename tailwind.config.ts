import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0A1628',
        accent: '#C9A84C',
        background: '#F8F9FC',
        surface: '#FFFFFF',
        textPrimary: '#0A1628',
        textMuted: '#64748B',
        border: '#E2E8F0',
        success: '#16A34A',
        warning: '#D97706',
        danger: '#DC2626',
      },
    },
  },
  plugins: [],
};

export default config;
