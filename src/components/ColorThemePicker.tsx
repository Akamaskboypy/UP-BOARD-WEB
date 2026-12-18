import { Check } from 'lucide-react';
import { COLOR_THEMES } from '../themes';
import type { ColorTheme, ThemeMode } from '../types';

interface ColorThemePickerProps {
  value: ColorTheme;
  onChange: (next: ColorTheme) => void;
  /** Current light / dark / black mode, so each preview shows how the theme looks right now */
  mode: ThemeMode;
}

export default function ColorThemePicker({ value, onChange, mode }: ColorThemePickerProps) {
  const isDark = mode !== 'light';
  return (
    <div role="radiogroup" aria-label="Colour theme" className="grid grid-cols-4 gap-2">
      {COLOR_THEMES.map((t) => {
        const active = value === t.id;
        const page = mode === 'pitch' ? '#000000' : isDark ? t.swatch.canvasDark : t.swatch.canvas;
        const card = isDark ? t.swatch.surfaceDark : '#FFFFFF';
        const accent = isDark ? t.swatch.accentDark : t.swatch.accent;
        const line = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.14)';
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(t.id)}
            className={`rounded-xl p-1.5 border text-left cursor-pointer transition-colors ${
              active
                ? 'border-blue-500 ring-2 ring-blue-500/30'
                : 'border-slate-200 dark:border-slate-800 pitch:border-zinc-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="relative h-14 rounded-lg p-1.5" style={{ backgroundColor: page }}>
              <div
                className="h-full rounded-md p-1.5 flex flex-col justify-between"
                style={{ backgroundColor: card, boxShadow: isDark ? 'none' : '0 0 0 1px rgba(15,23,42,0.06)' }}
              >
                <div className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: accent }} />
                <div className="space-y-1">
                  <div className="h-1 w-4/5 rounded-full" style={{ backgroundColor: line }} />
                  <div className="h-1 w-1/2 rounded-full" style={{ backgroundColor: line }} />
                </div>
              </div>
              {active && (
                <span
                  className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: accent }}
                >
                  <Check className="w-3 h-3" style={{ color: isDark ? '#000000' : '#FFFFFF' }} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="mt-1.5 px-0.5 text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{t.name}</div>
          </button>
        );
      })}
    </div>
  );
}
