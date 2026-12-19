import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, Flame, Maximize2, Pause, Play, Timer } from 'lucide-react';
import { SUBJECTS, SubjectConfig, chapterKey, unitLabel, unitProgress } from '../constants';
import { examPlans, paceLabel, type SubjectPlan } from '../plan';
import type { ProgressState, StudySessionLog, SubjectCode } from '../types';
import { ProgressRing, SubjectLegend, WeekChart, computeStreak, lastDaysTotals } from './charts';
import { formatDurationHuman, getLocalDateString } from '../time';
import { formatDate } from '../format';

export interface SubjectSummary {
  n: number;
  total: number;
  pct: number;
  earnedMarks: number;
  totalMarks: number;
}

interface HomeDashboardProps {
  readOnly: boolean;
  isDark: boolean;
  firstName: string | null;
  progress: ProgressState;
  studyLogs: StudySessionLog[];
  /** Study time today, including a session that is still running. */
  todaySeconds: number;
  globalStats: { doneCh: number; totalCh: number; pct: number; earnedMarks: number; totalMarks: number };
  getSubjectProgress: (id: SubjectCode) => SubjectSummary;
  session: {
    active: boolean;
    isRunning: boolean;
    clock: string;
    label: string;
    subject: SubjectConfig;
    chapter: string;
  };
  onStartPause: () => void;
  onOpenFocusMode: () => void;
  onOpenTimer: () => void;
  onOpenStats: () => void;
  onOpenSubject: (id: SubjectCode) => void;
  onStartChapterFocus: (id: SubjectCode, chapter: string) => void;
}

const GOAL_KEY = 'upboard_daily_goal_min';
const GOAL_OPTIONS = [60, 90, 120, 180, 240, 300, 360, 480];

const eyebrow = 'text-xs font-semibold tracking-wide text-(--a-text)';
const ghostButton =
  'press inline-flex items-center gap-2 h-11 px-4 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 pitch:hover:bg-zinc-900 cursor-pointer';
const accentButton = 'btn-accent press inline-flex items-center gap-2 h-11 px-5 rounded-full text-sm font-semibold cursor-pointer';

function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Studying late';
}

function readNumber(key: string, fallback: number): number {
  try {
    const v = parseInt(localStorage.getItem(key) || '', 10);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  } catch {
    return fallback;
  }
}

function examCountdown(days: number): string {
  if (days > 1) return `${days} days`;
  if (days === 1) return 'Tomorrow';
  if (days === 0) return 'Today';
  return 'Done';
}

/** What a subject still needs before its exam, in a few words */
function planLine(p: SubjectPlan): string {
  if (p.daysLeft < 0) return 'Exam done';
  if (p.left === 0) return p.toRevise > 0 ? `All done · ${p.toRevise} to revise` : 'All done and revised';
  return `${p.left} left · ${paceLabel(p.perDay)}`;
}

interface TopUnit {
  subject: SubjectConfig;
  label: string;
  marks: number;
  remaining: number;
  nextChapter: string;
}

export default function HomeDashboard({
  readOnly,
  isDark,
  firstName,
  progress,
  studyLogs,
  todaySeconds,
  globalStats,
  getSubjectProgress,
  session,
  onStartPause,
  onOpenFocusMode,
  onOpenTimer,
  onOpenStats,
  onOpenSubject,
  onStartChapterFocus,
}: HomeDashboardProps) {
  const [goalMinutes, setGoalMinutes] = useState(() => readNumber(GOAL_KEY, 180));

  const now = new Date();
  const accentOf = (s: SubjectConfig) => (isDark ? s.darkAccent : s.lightAccent);
  const streak = useMemo(() => computeStreak(studyLogs), [studyLogs]);
  const goalSeconds = goalMinutes * 60;
  const goalLeft = Math.max(0, goalSeconds - todaySeconds);

  const plans = useMemo(() => examPlans(progress), [progress]);
  const planOf = (id: SubjectCode) => plans.find((p) => p.subject.id === id)!;
  const nextExam = plans.find((p) => p.daysLeft >= 0) || null;
  const weekSeconds = useMemo(() => lastDaysTotals(studyLogs, 7).reduce((a, d) => a + d.totalSeconds, 0), [studyLogs]);

  // The unit with the most marks still open, across every subject, and its next chapter
  const topUnit = useMemo(() => {
    let best: TopUnit | null = null;
    SUBJECTS.forEach((s) =>
      s.data.forEach((u, idx) => {
        const { done, total } = unitProgress(s.id, u, progress);
        if (!total || done >= total || !u.marks || u.pickOne) return;
        const nextChapter = u.chapters.find((ch) => !progress[chapterKey(s.id, ch)]);
        const remaining = u.marks * (1 - done / total);
        if (nextChapter && (!best || remaining > best.remaining)) {
          best = { subject: s, label: unitLabel(u, idx), marks: u.marks, remaining, nextChapter };
        }
      })
    );
    return best as TopUnit | null;
  }, [progress]);

  // The last chapter you studied that is not ticked yet, else the chapter worth the most marks
  const upNext = useMemo(() => {
    const sorted = [...studyLogs].sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1));
    for (const log of sorted) {
      if (!log.chapter) continue;
      if (progress[chapterKey(log.subjectId, log.chapter)]) continue;
      const subject = SUBJECTS.find((s) => s.id === log.subjectId);
      const unitIdx = subject ? subject.data.findIndex((u) => u.chapters.includes(log.chapter!)) : -1;
      if (subject && unitIdx >= 0) {
        return { subject, chapter: log.chapter, resumed: true, detail: unitLabel(subject.data[unitIdx], unitIdx) };
      }
    }
    return topUnit
      ? { subject: topUnit.subject, chapter: topUnit.nextChapter, resumed: false, detail: `${topUnit.label} · ${topUnit.marks} marks` }
      : null;
  }, [studyLogs, progress, topUnit]);

  const recent = useMemo(
    () =>
      [...studyLogs]
        .filter((l) => l.durationSeconds > 0)
        .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
        .slice(0, 3),
    [studyLogs]
  );

  const dayLabel = (date: string) => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (date === getLocalDateString()) return 'Today';
    if (date === getLocalDateString(y)) return 'Yesterday';
    return formatDate(new Date(`${date}T12:00:00`), { day: 'numeric', month: 'short' });
  };

  const saveGoal = (minutes: number) => {
    setGoalMinutes(minutes);
    try {
      localStorage.setItem(GOAL_KEY, String(minutes));
    } catch {
      // Ignore storage errors
    }
  };

  const todayStatus =
    todaySeconds === 0
      ? 'Nothing studied yet today'
      : goalLeft === 0
        ? 'Daily goal reached 🎉'
        : `${formatDurationHuman(goalLeft)} to ${readOnly ? 'the daily' : 'your'} goal`;

  // The right-hand side of the Today card: the running session, what to study next, or (parents) recent sessions
  let todayMain;
  if (readOnly) {
    todayMain = (
      <div className="space-y-3 min-w-0">
        <div className={eyebrow}>Today</div>
        <div className="font-display text-2xl font-bold leading-tight text-slate-900 dark:text-slate-100">{todayStatus}</div>
        {recent.length > 0 && (
          <ul className="space-y-1.5">
            {recent.map((l) => {
              const subject = SUBJECTS.find((s) => s.id === l.subjectId) || SUBJECTS[0];
              return (
                <li key={l.id} className="flex items-center gap-2.5 text-sm min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(subject) }} />
                  <span className="flex-1 min-w-0 truncate text-slate-700 dark:text-slate-200">{l.chapter || subject.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {dayLabel(l.date)} · {formatDurationHuman(l.durationSeconds)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  } else if (session.active) {
    todayMain = (
      <div className="space-y-4 min-w-0">
        <div className="min-w-0">
          <div className={`${eyebrow} inline-flex items-center gap-2`}>
            <span className={`w-2 h-2 rounded-full bg-(--a) ${session.isRunning ? 'animate-pulse' : ''}`} />
            {session.label} · {session.isRunning ? 'running' : 'paused'}
          </div>
          <div className="mt-1 font-display text-5xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
            {session.clock}
          </div>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400 inline-flex items-center gap-2 max-w-full">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(session.subject) }} />
            <span className="truncate">
              {session.subject.name}
              {session.chapter ? ` · ${session.chapter}` : ''}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={onStartPause} className={accentButton}>
            {session.isRunning ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            {session.isRunning ? 'Pause' : 'Resume'}
          </button>
          <button type="button" onClick={onOpenFocusMode} className={ghostButton}>
            <Maximize2 className="w-4 h-4" />
            Focus mode
          </button>
          <button type="button" onClick={onOpenTimer} className={ghostButton}>
            <Timer className="w-4 h-4" />
            Timer
          </button>
        </div>
      </div>
    );
  } else if (upNext) {
    todayMain = (
      <div className="space-y-4 min-w-0">
        <div className="min-w-0">
          <div className={eyebrow}>{upNext.resumed ? 'Pick up where you left off' : 'Up next · most marks still open'}</div>
          <div className="mt-1 font-display text-2xl md:text-[26px] font-bold leading-tight text-slate-900 dark:text-slate-50 line-clamp-2">
            {upNext.chapter}
          </div>
          <div className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 inline-flex items-center gap-2 max-w-full">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(upNext.subject) }} />
            <span className="truncate">
              {upNext.subject.name} · {upNext.detail}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => onStartChapterFocus(upNext.subject.id, upNext.chapter)} className={accentButton}>
            <Play className="w-4 h-4 fill-current" />
            Start focus
          </button>
          <button type="button" onClick={onOpenTimer} className={ghostButton}>
            Choose something else
          </button>
        </div>
      </div>
    );
  } else {
    todayMain = (
      <div className="space-y-4">
        <div>
          <div className={eyebrow}>Every chapter is ticked</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-50">Time for revision</div>
        </div>
        <button type="button" onClick={onOpenTimer} className={accentButton}>
          <Timer className="w-4 h-4" />
          Open timer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <h1 className="font-display text-[28px] md:text-[32px] leading-tight font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {readOnly ? 'Study progress' : `${greeting(now.getHours())}${firstName ? `, ${firstName}` : ''}`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {nextExam && (
            <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-(--bg-surface) border border-(--line) text-sm font-medium text-slate-600 dark:text-slate-300">
              <CalendarDays className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              {nextExam.daysLeft === 0 ? 'First exam today' : `${nextExam.daysLeft} days to boards`}
            </span>
          )}
          {streak > 0 && (
            <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-sm font-semibold">
              <Flame className="w-4 h-4" />
              {streak}-day streak
            </span>
          )}
        </div>
      </div>

      {/* Today: progress towards the daily goal, and the one thing to do next */}
      <section
        aria-label="Today"
        className="card relative overflow-hidden p-5 md:p-7 bg-[radial-gradient(90%_140%_at_100%_0%,var(--a-soft),transparent_55%)] dark:bg-[radial-gradient(70%_120%_at_100%_0%,color-mix(in_oklab,var(--a)_7%,transparent),transparent_60%)]"
      >
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-6 md:gap-8">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <ProgressRing
              value={(Math.floor(todaySeconds / 60) * 60) / goalSeconds}
              size={148}
              stroke={12}
              color="var(--a)"
              trackClassName="stroke-(--a-soft) dark:stroke-slate-800 pitch:stroke-zinc-900"
            >
              <span className="font-display text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
                {formatDurationHuman(todaySeconds)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">today</span>
            </ProgressRing>
            {/* The label shows the goal; an invisible select on top of it opens the system picker */}
            <label className="relative inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 has-[:disabled]:hover:bg-transparent">
              Goal
              <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDurationHuman(goalSeconds)}</span>
              {!readOnly && <ChevronDown className="w-3.5 h-3.5" />}
              <select
                value={goalMinutes}
                disabled={readOnly}
                onChange={(e) => saveGoal(parseInt(e.target.value, 10))}
                aria-label="Daily goal"
                className="dark:[color-scheme:dark] absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-default"
              >
                {(GOAL_OPTIONS.includes(goalMinutes) ? GOAL_OPTIONS : [...GOAL_OPTIONS, goalMinutes].sort((a, b) => a - b)).map((m) => (
                  <option key={m} value={m}>
                    {formatDurationHuman(m * 60)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex-1 min-w-0">
            {todayMain}
            {!readOnly && todaySeconds > 0 && <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{todayStatus}</p>}
          </div>
        </div>
      </section>

      {/* Subjects: progress, exam countdown and the pace each one needs */}
      <section aria-labelledby="home-subjects">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 id="home-subjects" className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Subjects
          </h2>
          <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
            {globalStats.earnedMarks}/{globalStats.totalMarks} marks covered
          </span>
        </div>
        {/* A list on portrait screens, a row of tiles in landscape */}
        <div className="card overflow-hidden divide-y divide-(--line) lg:hidden">
          {SUBJECTS.map((s) => {
            const st = getSubjectProgress(s.id);
            const plan = planOf(s.id);
            const accent = accentOf(s);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSubject(s.id)}
                className="w-full flex items-center gap-4 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 pitch:hover:bg-zinc-900/60 active:bg-slate-100 dark:active:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <ProgressRing value={st.pct / 100} size={44} stroke={5} color={accent}>
                  <span className="text-[11px] font-bold tabular-nums text-slate-900 dark:text-slate-100">{st.pct}%</span>
                </ProgressRing>
                <span className="flex-1 min-w-0">
                  <span className="block font-display font-bold text-slate-900 dark:text-slate-100 truncate">{s.name}</span>
                  <span className="block text-xs tabular-nums text-slate-500 dark:text-slate-400 truncate">
                    {st.n}/{st.total} chapters · {st.earnedMarks}/{st.totalMarks} marks
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-sm font-semibold tabular-nums" style={{ color: accent }}>
                    {examCountdown(plan.daysLeft)}
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{planLine(plan)}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
              </button>
            );
          })}
        </div>
        <div className="hidden lg:grid grid-cols-5 gap-4">
          {SUBJECTS.map((s) => {
            const st = getSubjectProgress(s.id);
            const plan = planOf(s.id);
            const accent = accentOf(s);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSubject(s.id)}
                className="card p-4 text-left flex flex-col gap-4 hover:-translate-y-0.5 transition-[translate,scale] duration-200 active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <ProgressRing value={st.pct / 100} size={52} stroke={6} color={accent}>
                    <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">{st.pct}%</span>
                  </ProgressRing>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                    style={{ color: accent, backgroundColor: `color-mix(in oklab, ${accent} 12%, transparent)` }}
                  >
                    {examCountdown(plan.daysLeft)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-slate-900 dark:text-slate-100 truncate">{s.name}</div>
                  <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {st.n}/{st.total} chapters · {st.earnedMarks}/{st.totalMarks}M
                  </div>
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">{planLine(plan)}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* This week */}
      <section aria-labelledby="home-week" className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="flex items-baseline gap-2">
            <h2 id="home-week" className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              This week
            </h2>
            <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">{formatDurationHuman(weekSeconds)}</span>
          </div>
          <button
            type="button"
            onClick={onOpenStats}
            className="press inline-flex items-center gap-1 text-sm font-semibold text-(--a-text) cursor-pointer"
          >
            All stats
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <WeekChart logs={studyLogs} isDark={isDark} goalMinutes={goalMinutes} />
        <div className="mt-4">
          <SubjectLegend isDark={isDark} />
        </div>
      </section>
    </div>
  );
}
