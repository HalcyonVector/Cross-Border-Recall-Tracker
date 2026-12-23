import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

// Astryx controls as the panel of a baggage scanner: steel, ink and a white screen.
export const scannerTheme = defineTheme({
  name: 'scanner',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#18242c', '#fdfffc'],
    '--color-on-accent': ['#fdfffc', '#18242c'],
    '--color-text-primary': ['#18242c', '#fdfffc'],
    '--color-text-secondary': ['#465660', '#c5d0d2'],
    '--color-background-surface': ['#fdfffc', '#18242c'],
    '--color-border-control': ['#5b6c76', '#9db0b8'],
    '--radius-inner': '3px',
    '--radius-element': '5px',
    '--radius-container': '5px',
    '--font-family-body': "'B612', 'Segoe UI', sans-serif",
    '--font-family-heading': "'B612', 'Segoe UI', sans-serif",
  },
});
