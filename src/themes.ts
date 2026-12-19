import type { ColorTheme } from './types';

export interface ColorThemeOption {
  id: ColorTheme;
  name: string;
  /** Preview colours for the picker. The full palettes live in themes.css (both generated together). */
  swatch: { canvas: string; canvasDark: string; surfaceDark: string; accent: string; accentDark: string };
}

export const COLOR_THEMES: ColorThemeOption[] = [
  { id: 'phoenix', name: 'Phoenix', swatch: { canvas: '#F2F5F9', canvasDark: '#0B0F17', surfaceDark: '#121826', accent: '#F54900', accentDark: '#F54900' } },
  { id: 'classic', name: 'Blue', swatch: { canvas: '#F2F5F9', canvasDark: '#0B0F17', surfaceDark: '#121826', accent: '#155DFC', accentDark: '#51A2FF' } },
  { id: 'ocean', name: 'Ocean', swatch: { canvas: '#F3F6F8', canvasDark: '#090F12', surfaceDark: '#11181B', accent: '#007595', accentDark: '#00D3F2' } },
  { id: 'forest', name: 'Forest', swatch: { canvas: '#F4F6F5', canvasDark: '#0B100D', surfaceDark: '#131916', accent: '#007A55', accentDark: '#00D492' } },
  { id: 'lavender', name: 'Violet', swatch: { canvas: '#F5F5F8', canvasDark: '#0E0E13', surfaceDark: '#17161C', accent: '#7F22FE', accentDark: '#A684FF' } },
  { id: 'rose', name: 'Rose', swatch: { canvas: '#F8F5F5', canvasDark: '#120D0E', surfaceDark: '#1B1616', accent: '#EC003F', accentDark: '#FF637E' } },
  { id: 'graphite', name: 'Mono', swatch: { canvas: '#F6F6F6', canvasDark: '#0E0E0E', surfaceDark: '#171717', accent: '#171717', accentDark: '#F5F5F5' } },
];

export const DEFAULT_COLOR_THEME: ColorTheme = 'phoenix';

/** Themes that were dropped, and the one that replaced each */
const RETIRED: Record<string, ColorTheme> = { sunset: 'phoenix' };

export function isColorTheme(value: unknown): value is ColorTheme {
  return COLOR_THEMES.some((t) => t.id === value);
}

/** A saved theme id, mapped onto today's themes (null when it isn't one) */
export function savedColorTheme(value: unknown): ColorTheme | null {
  if (typeof value === 'string' && RETIRED[value]) return RETIRED[value];
  return isColorTheme(value) ? value : null;
}
