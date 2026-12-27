// The main tabs with a liquid glass droplet marking the open one. Tap a tab and the droplet springs
// over to it; or put a finger on the bar and slide, and it follows until you let go. While it moves
// it is a clear lens that magnifies the tab under it, and at rest it settles into a soft tinted pill.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface GlassTab<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** A small status dot on the icon */
  dot?: 'running' | 'paused' | null;
}

interface GlassTabsProps<T extends string> {
  tabs: GlassTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  vertical?: boolean;
}

/** Finger travel before a press counts as a slide, in px */
const SLOP = 8;
const TRAVEL_MS = 460;

export default function GlassTabs<T extends string>({ tabs, active, onSelect, vertical = false }: GlassTabsProps<T>) {
  const strip = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; sliding: boolean } | null>(null);
  const slid = useRef(false);
  const [slide, setSlide] = useState<number | null>(null);
  const [lifted, setLifted] = useState(false);
  const index = Math.max(0, tabs.findIndex((t) => t.id === active));

  // Moving to another tab: lift the droplet, stretch it along the way, then let it settle
  const from = useRef(index);
  useEffect(() => {
    if (from.current === index) return;
    from.current = index;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setLifted(true);
    const stretched = vertical ? '0.92 1.2' : '1.2 0.9';
    strip.current
      ?.querySelectorAll('.tab-pill, .tab-lens')
      .forEach((el) => el.animate({ scale: ['1 1', stretched, '1 1'], offset: [0, 0.35, 1] }, { duration: TRAVEL_MS, easing: 'ease-out' }));
    const t = window.setTimeout(() => setLifted(false), TRAVEL_MS - 80);
    return () => window.clearTimeout(t);
  }, [index, vertical]);

  const at = (e: PointerEvent) => {
    const r = strip.current!.getBoundingClientRect();
    const along = vertical ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    return Math.min(tabs.length - 1, Math.max(0, along * tabs.length - 0.5));
  };
  const onPointerDown = (e: PointerEvent) => {
    slid.current = false;
    if (e.isPrimary && e.button === 0) press.current = { x: e.clientX, y: e.clientY, sliding: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p) return;
    if (!p.sliding) {
      if (Math.abs(vertical ? e.clientY - p.y : e.clientX - p.x) < SLOP) return;
      p.sliding = true;
      strip.current!.setPointerCapture(e.pointerId);
      setLifted(true);
    }
    setSlide(at(e));
  };
  const endSlide = (choose: boolean) => {
    if (press.current?.sliding) {
      slid.current = true; // the click that follows a slide is not a tap on a tab
      const next = tabs[Math.round(slide ?? index)];
      setSlide(null);
      setLifted(false);
      if (choose && next.id !== active) onSelect(next.id);
    }
    press.current = null;
  };

  const lit = slide === null ? index : Math.round(slide);
  return (
    <div
      ref={strip}
      className="tab-strip"
      data-vertical={vertical || undefined}
      data-lifted={lifted || undefined}
      data-sliding={slide !== null || undefined}
      style={{ '--tabs': tabs.length, '--at': slide ?? index } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => endSlide(true)}
      onPointerCancel={() => endSlide(false)}
      onClickCapture={(e) => {
        if (slid.current) e.stopPropagation();
        slid.current = false;
      }}
    >
      <span aria-hidden="true" className="tab-pill" />
      {tabs.map((t, i) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t.id)}
          aria-current={t.id === active ? 'page' : undefined}
          data-lit={i === lit || undefined}
          className={`relative z-[1] min-w-0 h-14 flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer select-none press transition-colors duration-200 ${ i === lit ? 'font-semibold text-(--nav-active-fg)' : 'font-medium text-slate-600 dark:text-slate-300' }`}
        >
          <span className="relative">
            <t.icon className="w-[22px] h-[22px]" strokeWidth={i === lit ? 2.3 : 2} />
            {t.dot && (
              <span
                className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ${ t.dot === 'running' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500' }`}
              />
            )}
          </span>
          {t.label}
        </button>
      ))}
      <span aria-hidden="true" className="tab-lens" />
    </div>
  );
}
