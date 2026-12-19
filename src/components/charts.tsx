import type { ReactNode } from 'react';
import { SUBJECTS } from '../constants';
import type { StudySessionLog, SubjectCode } from '../types';
import { formatDurationHuman, getLocalDateString } from '../time';
import { formatDate } from '../format';

/** Circular progress ring. `value` is 0–1. */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  color,
  trackClassName = 'stroke-slate-100 dark:stroke-slate-800 pitch:stroke-zinc-900',
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  /** Any CSS colour, including var(--a) */
  color: string;
  trackClassName?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className={trackClassName}
        />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
            style={{ stroke: color, transition: 'stroke-dashoffset 500ms ease' }}
          />
        )}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
    </div>
  );
}

/** Consecutive days with study time, counting back from today (or yesterday if nothing yet today). */
export function computeStreak(logs: StudySessionLog[]): number {
  const studied = new Set(logs.filter((l) => l.durationSeconds > 0).map((l) => l.date));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (!studied.has(getLocalDateString(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (studied.has(getLocalDateString(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export interface DayTotals {
  date: string;
  label: string;
  isToday: boolean;
  totalSeconds: number;
  bySubject: Record<SubjectCode, number>;
}

/** Study time per day for the last `days` days, oldest first. */
export function lastDaysTotals(logs: StudySessionLog[], days: number, extraTodaySeconds = 0): DayTotals[] {
  const out: DayTotals[] = [];
  const index: Record<string, DayTotals> = {};
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const todayStr = getLocalDateString(today);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const date = getLocalDateString(d);
    const entry: DayTotals = {
      date,
      label: formatDate(d, { weekday: 'short' }),
      isToday: date === todayStr,
      totalSeconds: 0,
      bySubject: { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
    };
    index[date] = entry;
    out.push(entry);
  }
  logs.forEach((l) => {
    const e = index[l.date];
    if (!e || l.durationSeconds <= 0) return;
    e.totalSeconds += l.durationSeconds;
    if (l.subjectId in e.bySubject) e.bySubject[l.subjectId] += l.durationSeconds;
  });
  if (extraTodaySeconds > 0 && index[todayStr]) index[todayStr].totalSeconds += extraTodaySeconds;
  return out;
}

/** Study time per day as bars on soft tracks, coloured by subject, with an optional goal mark. */
export function WeekChart({
  logs,
  isDark,
  goalMinutes,
  days = 7,
  height = 120,
}: {
  logs: StudySessionLog[];
  isDark: boolean;
  goalMinutes?: number;
  days?: number;
  height?: number;
}) {
  const data = lastDaysTotals(logs, days);
  const goalSec = goalMinutes ? goalMinutes * 60 : 0;
  const maxSec = Math.max(goalSec, 3600, ...data.map((d) => d.totalSeconds));
  const goalPct = goalSec ? (goalSec / maxSec) * 100 : null;

  return (
    <div>
      <div className="flex items-end gap-2 sm:gap-3" style={{ height }}>
        {data.map((d) => {
          const pct = (d.totalSeconds / maxSec) * 100;
          return (
            <div key={d.date} className="flex-1 h-full flex justify-center min-w-0">
              <div
                className="relative w-full max-w-[40px] h-full rounded-[10px] overflow-hidden flex flex-col-reverse bg-slate-100 dark:bg-slate-800/60 pitch:bg-zinc-900"
                title={`${d.date}: ${formatDurationHuman(d.totalSeconds)}`}
              >
                <div className="w-full flex flex-col-reverse" style={{ height: `${d.totalSeconds > 0 ? Math.max(pct, 4) : 0}%` }}>
                  {SUBJECTS.map((s) => {
                    const sec = d.bySubject[s.id];
                    if (!sec) return null;
                    return (
                      <div
                        key={s.id}
                        style={{ height: `${(sec / d.totalSeconds) * 100}%`, backgroundColor: isDark ? s.darkAccent : s.lightAccent }}
                      />
                    );
                  })}
                </div>
                {goalPct !== null && (
                  <div
                    className="absolute inset-x-1.5 h-0.5 rounded-full bg-slate-900/15 dark:bg-white/20"
                    style={{ bottom: `${goalPct}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((d) => (
          <div key={d.date} className="flex-1 min-w-0 text-center leading-tight">
            <div className={`text-[11px] ${d.isToday ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'}`}>
              {d.isToday ? 'Today' : d.label}
            </div>
            <div className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500 truncate">
              {d.totalSeconds > 0 ? formatDurationHuman(d.totalSeconds) : '–'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Subject colour legend used under charts. */
export function SubjectLegend({ isDark }: { isDark: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
      {SUBJECTS.map((s) => (
        <span key={s.id} className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isDark ? s.darkAccent : s.lightAccent }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}
