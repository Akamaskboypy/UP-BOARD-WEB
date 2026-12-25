import { BookOpen, Check, Circle, Flame, Flower2, MoonStar, Snowflake, Sparkles, Trees, Waves, type LucideIcon } from 'lucide-react';
import { COLOR_THEMES, type ColorThemeOption } from '../themes';
import type { ColorTheme, ThemeMode } from '../types';

interface ColorThemePickerProps {
  value: ColorTheme;
  onChange: (next: ColorTheme) => void;
  /** Current light / dark / black mode, so each preview shows how the theme looks right now */
  mode: ThemeMode;
}

const ICONS: Record<string, LucideIcon> = { Snowflake, Sparkles, Flower2, MoonStar, Trees, Waves, Flame, BookOpen, Circle };

function Tile({ t, active, mode, onPick }: { t: ColorThemeOption; active: boolean; mode: ThemeMode; onPick: () => void }) {
  const isDark = mode !== 'light';
  const scene = t.group === 'scene';
  const page =
    mode === 'pitch'
      ? '#000000'
      : scene
        ? (isDark ? t.swatch.sceneDark : t.swatch.sceneLight)!
        : isDark
          ? t.swatch.canvasDark
          : t.swatch.canvas;
  const accent = isDark ? t.swatch.accentDark : t.swatch.accent;
  const card = isDark ? t.swatch.surfaceDark : '#FFFFFF';
  const line = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.14)';
  const Icon = ICONS[t.icon] || Circle;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={t.name}
      onClick={onPick}
      className={`group rounded-2xl p-1.5 border text-left cursor-pointer transition-[border-color,box-shadow] press ${ active ? 'border-(--a) ring-4 ring-(--a-soft)' : 'border-(--line) hover:border-slate-300 dark:hover:border-slate-600' }`}
    >
      <div className="relative h-[76px] rounded-xl overflow-hidden" style={{ background: page }}>
        {scene && (
          <Icon
            className="absolute left-2 top-2 w-4 h-4"
            style={{ color: isDark ? 'rgba(255,255,255,0.85)' : accent }}
            strokeWidth={2.2}
          />
        )}
        <div
          className="absolute right-2 bottom-2 w-[58%] h-[46%] rounded-lg p-1.5 flex flex-col justify-between"
          style={{
            backgroundColor: card,
            opacity: scene ? 0.9 : 1,
            boxShadow: isDark ? 'none' : '0 1px 3px rgba(15,23,42,0.12)',
          }}
        >
          <div className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: accent }} />
          <div className="h-1 w-4/5 rounded-full" style={{ backgroundColor: line }} />
        </div>
        {active && (
          <span
            className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center shadow-sm"
            style={{ backgroundColor: accent }}
          >
            <Check className="w-3 h-3" style={{ color: isDark && t.id !== 'phoenix' ? '#000000' : '#FFFFFF' }} strokeWidth={3} />
          </span>
        )}
      </div>
      <div className="mt-1.5 px-1 text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">{t.name}</div>
      <div className="px-1 pb-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">{t.tagline}</div>
    </button>
  );
}

export default function ColorThemePicker({ value, onChange, mode }: ColorThemePickerProps) {
  const groups: [string, ColorThemeOption[]][] = [
    ['Scenes', COLOR_THEMES.filter((t) => t.group === 'scene')],
    ['Simple', COLOR_THEMES.filter((t) => t.group === 'simple')],
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="space-y-4">
      {groups.map(([label, list]) => (
        <div key={label} className="space-y-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
          <div className="grid grid-cols-3 gap-2">
            {list.map((t) => (
              <Tile key={t.id} t={t} active={value === t.id} mode={mode} onPick={() => onChange(t.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
