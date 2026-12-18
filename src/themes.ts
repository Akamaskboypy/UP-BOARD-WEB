import type { ColorTheme } from './types';

export interface ColorThemeOption {
  id: ColorTheme;
  name: string;
  /** Preview colours for the picker. The full palettes live in themes.css. */
  swatch: { canvas: string; canvasDark: string; surfaceDark: string; accent: string; accentDark: string };
}

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'classic',
    name: 'Classic',
    swatch: { canvas: '#F8FAFC', canvasDark: '#0B0F17', surfaceDark: '#111827', accent: '#155DFC', accentDark: '#51A2FF' },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    swatch: { canvas: '#ECF9FB', canvasDark: '#031215', surfaceDark: '#021C21', accent: '#007595', accentDark: '#00D3F2' },
  },
  {
    id: 'forest',
    name: 'Forest',
    swatch: { canvas: '#EEF9F2', canvasDark: '#07120B', surfaceDark: '#0B1D13', accent: '#007A55', accentDark: '#00D492' },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    swatch: { canvas: '#FFF3EC', canvasDark: '#160D07', surfaceDark: '#23140C', accent: '#CA3500', accentDark: '#FF8904' },
  },
  {
    id: 'lavender',
    name: 'Lavender',
    swatch: { canvas: '#F6F4FF', canvasDark: '#100D18', surfaceDark: '#1A1526', accent: '#7F22FE', accentDark: '#A684FF' },
  },
  {
    id: 'rose',
    name: 'Rose',
    swatch: { canvas: '#FFF2F4', canvasDark: '#170B0E', surfaceDark: '#241316', accent: '#EC003F', accentDark: '#FF637E' },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    swatch: { canvas: '#F7F7F7', canvasDark: '#0F0F0F', surfaceDark: '#181818', accent: '#155DFC', accentDark: '#51A2FF' },
  },
];

export const DEFAULT_COLOR_THEME: ColorTheme = 'classic';

export function isColorTheme(value: unknown): value is ColorTheme {
  return COLOR_THEMES.some((t) => t.id === value);
}
