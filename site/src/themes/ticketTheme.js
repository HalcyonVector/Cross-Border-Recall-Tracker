import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

// Astryx controls in the ink and paper of a shop's shelf ticket.
export const ticketTheme = defineTheme({
  name: 'ticket',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#15130f', '#ffd400'],
    '--color-on-accent': ['#fffdf5', '#15130f'],
    '--color-text-primary': ['#15130f', '#fffdf5'],
    '--color-text-secondary': ['#4d483d', '#cfc9ba'],
    '--color-background-surface': ['#fffdf5', '#15130f'],
    '--color-border-control': ['#5f594c', '#a49d8c'],
    '--radius-inner': '0px',
    '--radius-element': '0px',
    '--radius-container': '0px',
    '--font-family-body': "'Archivo Variable', 'Arial Narrow', sans-serif",
    '--font-family-heading': "'Archivo Variable', 'Arial Narrow', sans-serif",
  },
});
