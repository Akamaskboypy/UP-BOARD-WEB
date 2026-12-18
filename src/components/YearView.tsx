import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SUBJECTS } from '../constants';
import type { StudySessionLog, SubjectCode } from '../types';
import { formatDurationHuman, getLocalDateString } from './StudyTimerCalendarView';

interface YearViewProps {
  studyLogs: StudySessionLog[];
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  isDark: boolean;
}

const GOAL_KEY = 'upboard_daily_goal_min';
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function readGoalMinutes(): number {
  try {
    const n = Number(localStorage.getItem(GOAL_KEY));
    return Number.isFinite(n) && n > 0 ? n : 180;
  } catch {
    return 180;
  }
}

/** UP Board sessions run from April to March: the session that contains `d` starts in this year. */
function sessionStartYear(d: Date): number {
  return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
}

/** 0 = nothing logged; 1–3 = thirds of the daily goal; 4 = goal met */
function levelFor(seconds: number, goalSeconds: number): 0 | 1 | 2 | 3 | 4 {
  if (seconds <= 0) return 0;
  const r = seconds / goalSeconds;
  if (r >= 1) return 4;
  if (r >= 2 / 3) return 3;
  if (r >= 1 / 3) return 2;
  return 1;
}

// One hue (the theme accent), light to dark in light mode and dark to bright in dark mode.
// Day numbers use whichever text colour reads on that fill.
const LEVEL_CELL = [
  'bg-slate-100 dark:bg-slate-800/45 pitch:bg-zinc-900 text-slate-400 dark:text-slate-500',
  'bg-blue-200 dark:bg-blue-800 text-slate-700 dark:text-white',
  'bg-blue-400 dark:bg-blue-600 text-slate-950 dark:text-white',
  'bg-blue-600 dark:bg-blue-400 text-white dark:text-slate-950',
  'bg-blue-800 dark:bg-blue-200 text-white dark:text-slate-950',
];

type Tip = { x: number; y: number; title: string; lines: { color?: string; text: string }[] };

export default function YearView({ studyLogs, selectedDate, onSelectDate, isDark }: YearViewProps) {
  const today = new Date();
  const todayStr = getLocalDateString(today);
  const currentSession = sessionStartYear(today);
  const [session, setSession] = useState(currentSession);
  const goalSeconds = readGoalMinutes() * 60;
  const cardRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  const byDate = useMemo(() => {
    const map: Record<string, { total: number; bySubject: Partial<Record<SubjectCode, number>> }> = {};
    for (const log of studyLogs) {
      const e = (map[log.date] ||= { total: 0, bySubject: {} });
      e.total += log.durationSeconds;
      e.bySubject[log.subjectId] = (e.bySubject[log.subjectId] || 0) + log.durationSeconds;
    }
    return map;
  }, [studyLogs]);

  const earliestSession = useMemo(() => {
    let min = currentSession;
    for (const log of studyLogs) {
      const s = sessionStartYear(new Date(`${log.date}T00:00:00`));
      if (s < min) min = s;
    }
    return min;
  }, [studyLogs, currentSession]);

  const exams = useMemo(() => {
    const m: Record<string, (typeof SUBJECTS)[number]> = {};
    SUBJECTS.forEach((s) => (m[s.examDate] = s));
    return m;
  }, []);

  const data = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => {
      const first = new Date(session, 3 + i, 1);
      const year = first.getFullYear();
      const month = first.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const lead = (first.getDay() + 6) % 7; // Monday first
      const days = Array.from({ length: daysInMonth }, (_, d) => {
        const date = new Date(year, month, d + 1);
        const dateStr = getLocalDateString(date);
        return { date, dateStr, day: d + 1, total: byDate[dateStr]?.total || 0, future: dateStr > todayStr };
      });
      const total = days.reduce((a, d) => a + d.total, 0);
      return { year, month, lead, days, total, future: first > today, studied: days.filter((d) => d.total > 0).length };
    });
    const allDays = months.flatMap((m) => m.days).filter((d) => !d.future);
    let longest = 0;
    let run = 0;
    for (const d of allDays) {
      run = d.total > 0 ? run + 1 : 0;
      if (run > longest) longest = run;
    }
    return {
      months,
      total: allDays.reduce((a, d) => a + d.total, 0),
      elapsed: allDays.length,
      studied: allDays.filter((d) => d.total > 0).length,
      goalDays: allDays.filter((d) => d.total >= goalSeconds).length,
      longest,
      maxMonth: Math.max(...months.map((m) => m.total)),
    };
  }, [session, byDate, todayStr, goalSeconds]);

  const showTip = (el: HTMLElement, title: string, lines: Tip['lines']) => {
    const card = cardRef.current;
    if (!card) return;
    const r = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const half = 110;
    const x = Math.min(Math.max(r.left + r.width / 2 - c.left, half + 4), c.width - half - 4);
    setTip({ x, y: r.top - c.top - 6, title, lines });
  };

  const dayTip = (el: HTMLElement, dateStr: string) => {
    const date = new Date(`${dateStr}T00:00:00`);
    const title = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    const lines: Tip['lines'] = [];
    const exam = exams[dateStr];
    if (exam) lines.push({ color: isDark ? exam.darkAccent : exam.lightAccent, text: `${exam.name} exam` });
    const e = byDate[dateStr];
    if (e && e.total > 0) {
      lines.push({ text: `${formatDurationHuman(e.total)} studied` });
      SUBJECTS.forEach((s) => {
        const v = e.bySubject[s.id];
        if (v) lines.push({ color: isDark ? s.darkAccent : s.lightAccent, text: `${s.name} · ${formatDurationHuman(v)}` });
      });
    } else if (dateStr <= todayStr) {
      lines.push({ text: 'No study logged' });
    }
    showTip(el, title, lines);
  };

  const accentBar = 'bg-blue-500 dark:bg-blue-400';
  const thirds = [goalSeconds / 3, (goalSeconds * 2) / 3, goalSeconds].map((s) => formatDurationHuman(Math.round(s / 60) * 60));
  const legend = [
    { level: 0, label: 'None' },
    { level: 1, label: `< ${thirds[0]}` },
    { level: 2, label: `< ${thirds[1]}` },
    { level: 3, label: `< ${thirds[2]}` },
    { level: 4, label: `${thirds[2]}+ (goal)` },
  ] as const;

  return (
    <div
      ref={cardRef}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setTip(null)}
      onClick={(e) => {
        // A tap on empty space closes the tooltip
        if (!(e.target as HTMLElement).closest('button')) setTip(null);
      }}
      className="@container relative bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-lg p-4 md:p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">Your study year</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            April {session} – March {session + 1} · tap any day to see it
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 p-0.5">
          <button
            type="button"
            aria-label="Previous session"
            disabled={session <= earliestSession}
            onClick={() => {
              setTip(null);
              setSession((s) => s - 1);
            }}
            className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-1 text-sm font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-100">
            {session}–{String((session + 1) % 100).padStart(2, '0')}
          </span>
          <button
            type="button"
            aria-label="Next session"
            disabled={session >= currentSession}
            onClick={() => {
              setTip(null);
              setSession((s) => s + 1);
            }}
            className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 @xl:grid-cols-4 gap-3">
        {[
          { label: 'Total studied', value: formatDurationHuman(data.total), sub: data.studied ? `${formatDurationHuman(data.total / data.studied)} per study day` : 'Nothing logged yet' },
          { label: 'Days studied', value: `${data.studied}`, sub: data.elapsed ? `of ${data.elapsed} days so far · ${Math.round((data.studied / data.elapsed) * 100)}%` : 'Session not started' },
          { label: 'Longest streak', value: `${data.longest} ${data.longest === 1 ? 'day' : 'days'}`, sub: 'in a row this session' },
          { label: 'Goal met', value: `${data.goalDays} ${data.goalDays === 1 ? 'day' : 'days'}`, sub: `${thirds[2]} or more` },
        ].map((s) => (
          <div key={s.label} className="rounded-lg bg-slate-50 dark:bg-slate-900/60 pitch:bg-(--bg-inset) px-3 py-2.5 min-w-0">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.label}</div>
            <div className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">{s.value}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Hours per month */}
      <div>
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">Time per month</div>
        <div className="flex items-end gap-1.5 h-24">
          {data.months.map((m) => {
            const pct = data.maxMonth > 0 ? m.total / data.maxMonth : 0;
            const isNow = m.year === today.getFullYear() && m.month === today.getMonth();
            const name = new Date(m.year, m.month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            const lines = m.future
              ? [{ text: 'Still to come' }]
              : [{ text: `${formatDurationHuman(m.total)} studied` }, { text: `${m.studied} ${m.studied === 1 ? 'day' : 'days'} with study` }];
            return (
              <button
                key={`${m.year}-${m.month}`}
                type="button"
                aria-label={`${name}: ${m.future ? 'still to come' : formatDurationHuman(m.total)}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && showTip(e.currentTarget, name, lines)}
                onClick={(e) => showTip(e.currentTarget, name, lines)}
                className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1 cursor-pointer group"
              >
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-[4px] transition-opacity group-hover:opacity-80 ${
                      m.total > 0 ? accentBar : 'bg-slate-100 dark:bg-slate-800/70 pitch:bg-zinc-900'
                    }`}
                    style={{ height: m.total > 0 ? `max(4px, ${pct * 100}%)` : '2px' }}
                  />
                </div>
                <span
                  className={`text-[10px] font-mono leading-none ${
                    isNow ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {new Date(m.year, m.month, 1).toLocaleDateString('en-US', { month: 'narrow' })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        {legend.map((l) => (
          <span key={l.level} className="inline-flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-[3px] ${LEVEL_CELL[l.level]}`} />
            {l.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] ring-2 ring-inset ring-slate-500 dark:ring-slate-400" />
          Exam day
        </span>
      </div>

      {/* Twelve months */}
      <div className="grid grid-cols-2 @md:grid-cols-3 @2xl:grid-cols-4 gap-x-5 gap-y-5">
        {data.months.map((m) => {
          const isNow = m.year === today.getFullYear() && m.month === today.getMonth();
          return (
            <div key={`${m.year}-${m.month}`} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className={`text-xs font-semibold ${isNow ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-200'}`}>
                  {new Date(m.year, m.month, 1).toLocaleDateString('en-US', { month: 'short' })}{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-500">{m.year}</span>
                  {isNow && <span className={`inline-block w-1.5 h-1.5 rounded-full ml-1.5 align-middle ${accentBar}`} />}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {m.total > 0 ? formatDurationHuman(m.total) : m.future ? '' : '—'}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-[3px]">
                {WEEKDAYS.map((w, i) => (
                  <span key={i} className="text-[9px] text-center text-slate-400 dark:text-slate-500 leading-4">
                    {w}
                  </span>
                ))}
                {Array.from({ length: m.lead }, (_, i) => (
                  <span key={`b${i}`} />
                ))}
                {m.days.map((d) => {
                  const exam = exams[d.dateStr];
                  const isSelected = d.dateStr === selectedDate;
                  const isToday = d.dateStr === todayStr;
                  const lvl = levelFor(d.total, goalSeconds);
                  const examColor = exam ? (isDark ? exam.darkAccent : exam.lightAccent) : undefined;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      disabled={d.future && !exam}
                      aria-label={`${d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${
                        exam ? `${exam.name} exam` : d.future ? 'upcoming' : formatDurationHuman(d.total)
                      }`}
                      aria-pressed={isSelected}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && dayTip(e.currentTarget, d.dateStr)}
                      onClick={(e) => {
                        dayTip(e.currentTarget, d.dateStr);
                        if (!d.future) onSelectDate(d.dateStr);
                      }}
                      style={examColor ? { boxShadow: `inset 0 0 0 2px ${examColor}` } : undefined}
                      className={`aspect-square rounded-[4px] flex items-center justify-center text-[9px] @2xl:text-[10px] font-mono tabular-nums leading-none select-none ${
                        d.future
                          ? exam
                            ? 'text-slate-800 dark:text-slate-100 font-semibold'
                            : 'text-slate-300 dark:text-slate-600 border border-slate-200/80 dark:border-slate-800 pitch:border-zinc-800'
                          : LEVEL_CELL[lvl]
                      } ${d.future && !exam ? 'cursor-default' : 'cursor-pointer hover:brightness-110'} ${
                        isSelected
                          ? 'outline-2 outline-offset-1 outline-slate-900 dark:outline-white'
                          : isToday
                          ? 'outline-1 outline-offset-1 outline-slate-400 dark:outline-slate-500'
                          : ''
                      } ${isToday ? 'font-bold' : ''}`}
                    >
                      {d.day}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tooltip: follows the mouse on desktop, stays put after a tap on touch screens */}
      {tip && (
        <div
          role="status"
          className="absolute z-20 pointer-events-none w-max max-w-[220px] -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 dark:bg-slate-100 pitch:bg-zinc-100 text-white dark:text-slate-900 shadow-lg px-3 py-2 text-xs"
          style={{ left: tip.x, top: tip.y }}
        >
          <div className="font-semibold">{tip.title}</div>
          {tip.lines.map((l, i) => (
            <div key={i} className="flex items-center gap-1.5 mt-0.5 opacity-90">
              {l.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: l.color }} />}
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
