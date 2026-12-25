import type { ColorTheme } from './types';

export type SceneEffect = 'snow' | 'aurora' | 'petals' | 'stars' | 'fireflies' | 'bubbles' | 'embers';

export interface ColorThemeOption {
  id: ColorTheme;
  name: string;
  /** scene: a painted background with a moving effect; simple: a calm solid page */
  group: 'scene' | 'simple';
  effect: SceneEffect | null;
  /** lucide icon name for the picker */
  icon: string;
  tagline: string;
  /** Preview colours for the picker. The full palettes live in themes.css (both generated together). */
  swatch: {
    canvas: string;
    canvasDark: string;
    surfaceDark: string;
    accent: string;
    accentDark: string;
    sceneLight?: string;
    sceneDark?: string;
  };
}

// Generated with src/themes.css by the theme script: keep the two in step
export const COLOR_THEMES: ColorThemeOption[] = [
  { id: 'winter', name: 'Winter', group: 'scene', effect: 'snow', icon: 'Snowflake', tagline: 'Falling snow', swatch: {"canvas": "#C9DFF4", "canvasDark": "#071426", "surfaceDark": "#0C1C25", "accent": "#0084D1", "accentDark": "#00BCFF", "sceneLight": "linear-gradient(180deg, #C9DFF4 0%, #DDEBF8 42%, #EEF5FC 100%)", "sceneDark": "linear-gradient(180deg, #071426 0%, #0B1E38 55%, #11294A 100%)"} },
  { id: 'aurora', name: 'Aurora', group: 'scene', effect: 'aurora', icon: 'Sparkles', tagline: 'Northern lights', swatch: {"canvas": "#E1F3F0", "canvasDark": "#020A10", "surfaceDark": "#0C1D1D", "accent": "#009689", "accentDark": "#00D5BE", "sceneLight": "linear-gradient(180deg, #E1F3F0 0%, #EDF7F6 50%, #F6FAFB 100%)", "sceneDark": "linear-gradient(180deg, #020A10 0%, #041219 60%, #06161E 100%)"} },
  { id: 'sakura', name: 'Sakura', group: 'scene', effect: 'petals', icon: 'Flower2', tagline: 'Cherry blossoms', swatch: {"canvas": "#FBE3EB", "canvasDark": "#1A0C15", "surfaceDark": "#1F171A", "accent": "#E60076", "accentDark": "#FB64B6", "sceneLight": "linear-gradient(180deg, #FBE3EB 0%, #FDEEF3 45%, #FFF8FA 100%)", "sceneDark": "linear-gradient(180deg, #1A0C15 0%, #22101C 55%, #2A1422 100%)"} },
  { id: 'night', name: 'Starry night', group: 'scene', effect: 'stars', icon: 'MoonStar', tagline: 'Twinkling stars', swatch: {"canvas": "#DCDCF6", "canvasDark": "#141943", "surfaceDark": "#161826", "accent": "#4F39F6", "accentDark": "#7C86FF", "sceneLight": "linear-gradient(180deg, #DCDCF6 0%, #E8E4F6 45%, #F7E9EF 100%)", "sceneDark": "linear-gradient(180deg, #141943 0%, #0C0F2C 45%, #07081A 100%)"} },
  { id: 'forest', name: 'Forest', group: 'scene', effect: 'fireflies', icon: 'Trees', tagline: 'Fireflies', swatch: {"canvas": "#DCEEE2", "canvasDark": "#030F0A", "surfaceDark": "#111C16", "accent": "#007A55", "accentDark": "#00D492", "sceneLight": "linear-gradient(180deg, #DCEEE2 0%, #E9F4ED 45%, #F4FAF6 100%)", "sceneDark": "linear-gradient(180deg, #030F0A 0%, #061811 55%, #0A2017 100%)"} },
  { id: 'ocean', name: 'Ocean', group: 'scene', effect: 'bubbles', icon: 'Waves', tagline: 'Sunlit water', swatch: {"canvas": "#CBEAF4", "canvasDark": "#073047", "surfaceDark": "#0D1C20", "accent": "#007595", "accentDark": "#00D3F2", "sceneLight": "linear-gradient(180deg, #CBEAF4 0%, #DFF2F8 45%, #EEF8FB 100%)", "sceneDark": "linear-gradient(180deg, #073047 0%, #05202F 45%, #03121C 100%)"} },
  { id: 'phoenix', name: 'Ember', group: 'scene', effect: 'embers', icon: 'Flame', tagline: 'Rising sparks', swatch: {"canvas": "#FFF2E6", "canvasDark": "#110805", "surfaceDark": "#1E1815", "accent": "#F54900", "accentDark": "#F54900", "sceneLight": "radial-gradient(130% 55% at 50% 112%, #FFD3AE 0%, rgba(255, 211, 174, 0) 70%), linear-gradient(180deg, #FFF2E6 0%, #FFF7F0 100%)", "sceneDark": "radial-gradient(130% 55% at 50% 112%, #5C1F0A 0%, rgba(92, 31, 10, 0) 70%), linear-gradient(180deg, #110805 0%, #160A06 60%, #1C0D07 100%)"} },
  { id: 'classic', name: 'Blue', group: 'simple', effect: null, icon: 'Circle', tagline: 'Clean and calm', swatch: {"canvas": "#EEF3FA", "canvasDark": "#0B111C", "surfaceDark": "#131A27", "accent": "#155DFC", "accentDark": "#51A2FF"} },
  { id: 'lavender', name: 'Violet', group: 'simple', effect: null, icon: 'Circle', tagline: 'Soft violet', swatch: {"canvas": "#F3F0FB", "canvasDark": "#0F0C1A", "surfaceDark": "#191823", "accent": "#7F22FE", "accentDark": "#A684FF"} },
  { id: 'rose', name: 'Rose', group: 'simple', effect: null, icon: 'Circle', tagline: 'Warm rose', swatch: {"canvas": "#FBF0F2", "canvasDark": "#140C0F", "surfaceDark": "#201718", "accent": "#EC003F", "accentDark": "#FF637E"} },
  { id: 'sand', name: 'Paper', group: 'simple', effect: null, icon: 'BookOpen', tagline: 'Like a notebook', swatch: {"canvas": "#F4EDE0", "canvasDark": "#14110C", "surfaceDark": "#1E1912", "accent": "#BB4D00", "accentDark": "#FFB900"} },
  { id: 'graphite', name: 'Mono', group: 'simple', effect: null, icon: 'Circle', tagline: 'Black and white', swatch: {"canvas": "#F3F3F4", "canvasDark": "#0C0C0D", "surfaceDark": "#191919", "accent": "#171717", "accentDark": "#F5F5F5"} },
];

export const DEFAULT_COLOR_THEME: ColorTheme = 'winter';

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

export function themeOption(id: ColorTheme): ColorThemeOption {
  return COLOR_THEMES.find((t) => t.id === id) || COLOR_THEMES[0];
}
