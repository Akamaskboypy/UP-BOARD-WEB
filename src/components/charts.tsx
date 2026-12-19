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
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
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
          className="stroke-slate-100 dark:stroke-slate-800 pitch:stroke-zinc-900"
        />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
            style={{ transition: 'stroke-dashoffset 500ms ease' }}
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

/** Stacked bar chart of study time per day, coloured by subject, with an optional goal line. */
export function WeekChart({
  logs,
  isDark,
  goalMinutes,
  days = 7,
  height = 132,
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
      <div className="relative" style={{ height }}>
        {goalPct !== null && (
          <div
            className="absolute inset-x-0 border-t border-dashed border-slate-300 dark:border-slate-700 pitch:border-zinc-700"
            style={{ bottom: `calc(${goalPct / 100} * (100% - 16px))` }}
          >
            <span className="absolute right-0 -top-4 text-[10px] font-mono text-slate-400 dark:text-slate-500">
              goal
            </span>
          </div>
        )}
        <div className="absolute inset-0 flex items-end gap-2 sm:gap-3">
          {data.map((d) => {
            const pct = (d.totalSeconds / maxSec) * 100;
            return (
              <div key={d.date} className="flex-1 h-full flex flex-col justify-end items-center gap-1 min-w-0">
                {d.totalSeconds > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatDurationHuman(d.totalSeconds)}
                  </span>
                )}
                <div
                  className={`w-full max-w-[44px] rounded-md overflow-hidden flex flex-col-reverse ${
                    d.totalSeconds > 0 ? '' : 'bg-slate-100 dark:bg-slate-800/70 pitch:bg-zinc-900'
                  }`}
                  style={{ height: d.totalSeconds > 0 ? `calc(${Math.max(pct, 3) / 100} * (100% - 16px))` : 4 }}
                  title={`${d.date}: ${formatDurationHuman(d.totalSeconds)}`}
                >
                  {SUBJECTS.map((s) => {
                    const sec = d.bySubject[s.id];
                    if (!sec) return null;
                    return (
                      <div
                        key={s.id}
                        style={{
                          height: `${(sec / d.totalSeconds) * 100}%`,
                          backgroundColor: isDark ? s.darkAccent : s.lightAccent,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((d) => (
          <div
            key={d.date}
            className={`flex-1 text-center text-[11px] ${
              d.isToday
                ? 'font-semibold text-slate-900 dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {d.isToday ? 'Today' : d.label}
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
