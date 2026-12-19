import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Flame,
  Maximize2,
  Pause,
  Play,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { SUBJECTS, SubjectConfig, chapterKey, daysUntil, subjectStages, unitLabel, unitProgress } from '../constants';
import { REVISION_DAYS, examPlans, paceLabel } from '../plan';
import type { ProgressState, StudySessionLog, SubjectCode } from '../types';
import { ProgressRing, SubjectLegend, WeekChart, computeStreak } from './charts';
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
  onJumpToUnit: (id: SubjectCode, unitIdx: number) => void;
  onStartChapterFocus: (id: SubjectCode, chapter: string) => void;
}

const GOAL_KEY = 'upboard_daily_goal_min';
const GOAL_OPTIONS = [60, 90, 120, 180, 240, 300, 360, 480];

const card =
  'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-2xl';
const cardTitle = 'text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5';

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
  onJumpToUnit,
  onStartChapterFocus,
}: HomeDashboardProps) {
  const [goalMinutes, setGoalMinutes] = useState(() => readNumber(GOAL_KEY, 180));

  const now = new Date();
  const accentOf = (s: SubjectConfig) => (isDark ? s.darkAccent : s.lightAccent);
  const streak = useMemo(() => computeStreak(studyLogs), [studyLogs]);
  const goalSeconds = goalMinutes * 60;
  const goalLeft = Math.max(0, goalSeconds - todaySeconds);

  // Board exam timetable with a finishing plan per subject, earliest exam first
  const plans = useMemo(() => examPlans(progress), [progress]);
  const nextExam = plans.find((p) => p.daysLeft >= 0) || null;
  const examDay = (date: string) =>
    formatDate(new Date(`${date}T12:00:00`), { weekday: 'short', month: 'short', day: 'numeric' }, 'en-US');
  const monthDay = (d: Date) => formatDate(d, { month: 'short', day: 'numeric' }, 'en-US');
  const totalPerDay = plans.filter((p) => p.daysLeft >= 0).reduce((a, p) => a + p.perDay, 0);

  // Chapters done / revised / practised across every subject
  const stages = useMemo(
    () =>
      SUBJECTS.reduce(
        (acc, s) => {
          const st = subjectStages(s, progress);
          return { done: acc.done + st.done, revised: acc.revised + st.revised, practised: acc.practised + st.practised, total: acc.total + st.total };
        },
        { done: 0, revised: 0, practised: 0, total: 0 }
      ),
    [progress]
  );

  // Units worth the most marks that are not finished yet, across every subject
  const nextUp = useMemo(() => {
    const items: {
      subject: SubjectConfig;
      idx: number;
      label: string;
      marks: number;
      remaining: number;
      done: number;
      total: number;
      nextChapter: string | null;
    }[] = [];
    SUBJECTS.forEach((s) =>
      s.data.forEach((u, idx) => {
        const { done, total } = unitProgress(s.id, u, progress);
        if (!total || done >= total || !u.marks) return;
        items.push({
          subject: s,
          idx,
          label: unitLabel(u, idx),
          marks: u.marks,
          remaining: u.marks * (1 - done / total),
          done,
          total,
          nextChapter: u.pickOne ? null : u.chapters.find((ch) => !progress[chapterKey(s.id, ch)]) || null,
        });
      })
    );
    return items.sort((a, b) => b.remaining - a.remaining).slice(0, 4);
  }, [progress]);

  // The last chapter you studied that is not ticked yet, else the top high-yield chapter
  const continueItem = useMemo(() => {
    const sorted = [...studyLogs].sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1));
    for (const log of sorted) {
      if (!log.chapter) continue;
      if (progress[chapterKey(log.subjectId, log.chapter)]) continue;
      const subject = SUBJECTS.find((s) => s.id === log.subjectId);
      if (subject && subject.data.some((u) => u.chapters.includes(log.chapter!))) {
        return { subject, chapter: log.chapter, resumed: true };
      }
    }
    const first = nextUp.find((n) => n.nextChapter);
    return first ? { subject: first.subject, chapter: first.nextChapter!, resumed: false } : null;
  }, [studyLogs, progress, nextUp]);

  const recent = useMemo(
    () =>
      [...studyLogs]
        .filter((l) => l.durationSeconds > 0)
        .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
        .slice(0, 3),
    [studyLogs]
  );

  const dayLabel = (date: string) => {
    const today = getLocalDateString();
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (date === today) return 'Today';
    if (date === getLocalDateString(y)) return 'Yesterday';
    return formatDate(new Date(`${date}T12:00:00`), { day: 'numeric', month: 'short' });
  };

  const recentList =
    recent.length > 0 ? (
      <div className="space-y-2">
        <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">Recent sessions</div>
        {recent.map((l) => {
          const subject = SUBJECTS.find((s) => s.id === l.subjectId) || SUBJECTS[0];
          return (
            <div key={l.id} className="flex items-center gap-2.5 text-sm min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(subject) }} />
              <span className="flex-1 min-w-0 truncate text-slate-700 dark:text-slate-200">
                {l.chapter || subject.name}
                {l.chapter && <span className="text-slate-400 dark:text-slate-500"> · {subject.name}</span>}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {dayLabel(l.date)} · {formatDurationHuman(l.durationSeconds)}
              </span>
            </div>
          );
        })}
      </div>
    ) : null;

  const saveGoal = (minutes: number) => {
    setGoalMinutes(minutes);
    try {
      localStorage.setItem(GOAL_KEY, String(minutes));
    } catch {
      // Ignore storage errors
    }
  };

  const todayAccent = isDark ? '#34D399' : '#059669';

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500 dark:text-slate-400">
            {formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {readOnly ? 'Study progress' : `${greeting(now.getHours())}${firstName ? `, ${firstName}` : ''}`}
          </h1>
        </div>
        {streak > 0 && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 pitch:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-300 text-sm font-semibold">
            <Flame className="w-4 h-4" />
            {streak}-day streak
          </div>
        )}
      </div>

      {/* Today · exam countdown · readiness */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <section className={`${card} p-5 sm:col-span-2 lg:col-span-5 flex items-center gap-5`}>
          <ProgressRing value={(Math.floor(todaySeconds / 60) * 60) / goalSeconds} size={124} stroke={11} color={todayAccent}>
            <span className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatDurationHuman(todaySeconds)}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              of {formatDurationHuman(goalSeconds)}
            </span>
          </ProgressRing>
          <div className="min-w-0 space-y-2">
            <div className={cardTitle}>
              <Target className="w-3.5 h-3.5" />
              Today
            </div>
            <div className="font-display text-lg font-bold leading-snug text-slate-900 dark:text-slate-100">
              {todaySeconds === 0
                ? 'Nothing studied yet'
                : goalLeft === 0
                ? 'Daily goal reached 🎉'
                : `${formatDurationHuman(goalLeft)} to ${readOnly ? 'the daily' : 'your'} goal`}
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              Daily goal
              <select
                value={goalMinutes}
                disabled={readOnly}
                onChange={(e) => saveGoal(parseInt(e.target.value, 10))}
                className="dark:[color-scheme:dark] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-slate-50 dark:bg-slate-900 pitch:bg-black text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer disabled:cursor-default"
              >
                {(GOAL_OPTIONS.includes(goalMinutes) ? GOAL_OPTIONS : [...GOAL_OPTIONS, goalMinutes].sort((a, b) => a - b)).map(
                  (m) => (
                    <option key={m} value={m}>
                      {formatDurationHuman(m * 60)}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>
        </section>

        <section className={`${card} p-5 lg:col-span-4 flex flex-col gap-3`}>
          <div className={cardTitle}>
            <CalendarDays className="w-3.5 h-3.5" />
            Board exams
          </div>
          {nextExam ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {nextExam.daysLeft === 0 ? 'Today' : nextExam.daysLeft}
                </span>
                {nextExam.daysLeft > 0 && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {nextExam.daysLeft === 1 ? 'day' : 'days'} to {nextExam.subject.name}
                  </span>
                )}
              </div>
              {nextExam.daysLeft === 0 && (
                <div className="text-sm text-slate-500 dark:text-slate-400">{nextExam.subject.name} · all the best!</div>
              )}
            </div>
          ) : (
            <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Board exams finished 🎉</div>
          )}
          <ul className="space-y-2">
            {plans.map((p) => {
              const isNext = nextExam?.subject.id === p.subject.id;
              const past = p.daysLeft < 0;
              const planText = past
                ? 'Exam done'
                : p.left === 0
                ? p.toRevise > 0
                  ? `All chapters done · ${p.toRevise} to revise`
                  : 'All done and revised'
                : p.daysToFinish > 0
                ? `${p.left} left · ${paceLabel(p.perDay)} to finish by ${monthDay(p.finishBy)}`
                : `${p.left} left · revision week, ${paceLabel(p.perDay)}`;
              return (
                <li key={p.subject.id} className={past ? 'opacity-50' : ''}>
                  <div
                    className={`flex items-center gap-2 text-sm ${
                      isNext ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(p.subject) }} />
                    <span className={`flex-1 min-w-0 truncate ${past ? 'line-through' : ''}`}>{p.subject.name}</span>
                    <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400 font-normal">
                      {examDay(p.subject.examDate)}
                    </span>
                    <span className="shrink-0 w-9 text-right text-xs font-mono tabular-nums">
                      {past ? '' : `${p.daysLeft}d`}
                    </span>
                  </div>
                  <div className="pl-4 text-xs text-slate-500 dark:text-slate-400 truncate">{planText}</div>
                </li>
              );
            })}
          </ul>
          {nextExam && totalPerDay > 0 && (
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pitch:border-zinc-900 pt-2">
              About {paceLabel(totalPerDay).replace(' a day', '')} chapters a day in all, finishing each subject a week
              ({REVISION_DAYS} days) before its exam to leave time for revision.
            </p>
          )}
        </section>

        <section className={`${card} p-5 lg:col-span-3 flex flex-col gap-4`}>
          <div className={cardTitle}>
            <Sparkles className="w-3.5 h-3.5" />
            Exam readiness
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {globalStats.earnedMarks}
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400">/ {globalStats.totalMarks} marks covered</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden flex">
              {SUBJECTS.map((s) => {
                const st = getSubjectProgress(s.id);
                return (
                  <div
                    key={s.id}
                    style={{
                      width: `${(st.earnedMarks / Math.max(1, globalStats.totalMarks)) * 100}%`,
                      backgroundColor: accentOf(s),
                    }}
                  />
                );
              })}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {globalStats.pct}% of all chapters done
            </div>
          </div>
          {/* How far the chapters have got: done, revised, previous-year questions practised */}
          <div className="space-y-2">
            {[
              { label: 'Done', value: stages.done },
              { label: 'Revised', value: stages.revised },
              { label: 'PYQs practised', value: stages.practised },
            ].map((r) => (
              <div key={r.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{r.label}</span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    {r.value}/{stages.total}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500 dark:bg-blue-400"
                    style={{ width: `${(r.value / Math.max(1, stages.total)) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Session in progress / continue · high-yield next */}
      <div className="grid gap-4 lg:grid-cols-2">
        {!readOnly && (
          <section className={`${card} p-5 flex flex-col justify-between gap-4`}>
            {session.active ? (
              <>
                <div className="space-y-1">
                  <div className={cardTitle}>
                    <span
                      className={`w-2 h-2 rounded-full ${session.isRunning ? 'animate-pulse' : ''}`}
                      style={{ backgroundColor: accentOf(session.subject) }}
                    />
                    {session.isRunning ? 'Session running' : 'Session paused'} · {session.label}
                  </div>
                  <div className="font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {session.clock}
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300 truncate">
                    {session.subject.name}
                    {session.chapter ? ` · ${session.chapter}` : ''}
                  </div>
                </div>
                {recentList}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onStartPause}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white dark:text-slate-950 cursor-pointer"
                    style={{ backgroundColor: accentOf(session.subject) }}
                  >
                    {session.isRunning ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    {session.isRunning ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenFocusMode}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                    Focus mode
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTimer}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Timer className="w-4 h-4" />
                    Timer
                  </button>
                </div>
              </>
            ) : continueItem ? (
              <>
                <div className="space-y-1 min-w-0">
                  <div className={cardTitle}>
                    <Play className="w-3.5 h-3.5" />
                    {continueItem.resumed ? 'Pick up where you left off' : 'Start with a high-marks chapter'}
                  </div>
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                    {continueItem.chapter}
                  </div>
                  <div className="text-sm text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accentOf(continueItem.subject) }} />
                    {continueItem.subject.name}
                  </div>
                </div>
                {recentList}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onStartChapterFocus(continueItem.subject.id, continueItem.chapter)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white dark:text-slate-950 cursor-pointer"
                    style={{ backgroundColor: accentOf(continueItem.subject) }}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start focus
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTimer}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Timer className="w-4 h-4" />
                    Choose something else
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <div className={cardTitle}>
                    <Sparkles className="w-3.5 h-3.5" />
                    Everything is ticked
                  </div>
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                    Time for revision
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenTimer}
                  className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-sm font-semibold cursor-pointer"
                >
                  <Timer className="w-4 h-4" />
                  Open timer
                </button>
              </>
            )}
          </section>
        )}

        <section className={`${card} p-5 ${readOnly ? 'lg:col-span-2' : ''}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className={cardTitle}>
              <Target className="w-3.5 h-3.5" />
              Most marks still open
            </div>
          </div>
          {nextUp.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Every unit is done. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70 pitch:divide-zinc-900 -mx-2">
              {nextUp.map((item) => (
                <li key={`${item.subject.id}-${item.idx}`}>
                  <button
                    type="button"
                    onClick={() => onJumpToUnit(item.subject.id, item.idx)}
                    className="w-full px-2 py-2.5 flex items-center gap-3 text-left rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 pitch:hover:bg-zinc-900/60 cursor-pointer"
                  >
                    <span
                      className="w-1 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: accentOf(item.subject) }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.subject.name} · {item.done}/{item.total} done
                        {item.nextChapter ? ` · next: ${item.nextChapter}` : ''}
                      </span>
                    </span>
                    <span className="text-sm font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                      {item.marks}M
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Subjects */}
      <section>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">Subjects</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
          {SUBJECTS.map((s) => {
            const st = getSubjectProgress(s.id);
            const accent = accentOf(s);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSubject(s.id)}
                className={`${card} p-4 text-left flex flex-col gap-3 hover:shadow-md hover:-translate-y-0.5 transition-[box-shadow,translate,scale] active:scale-[0.98] cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2">
                  <ProgressRing value={st.pct / 100} size={52} stroke={6} color={accent}>
                    <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">{st.pct}%</span>
                  </ProgressRing>
                  <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-slate-900 dark:text-slate-100 truncate">{s.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {st.n}/{st.total} chapters · {st.earnedMarks}/{st.totalMarks}M
                  </div>
                  <div className="mt-1 text-xs font-medium tabular-nums" style={{ color: accent }}>
                    {(() => {
                      const d = daysUntil(s.examDate);
                      return d > 1 ? `Exam in ${d} days` : d === 1 ? 'Exam tomorrow' : d === 0 ? 'Exam today' : 'Exam done';
                    })()}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* This week */}
      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">This week</h2>
          <button
            type="button"
            onClick={onOpenStats}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
          >
            Calendar & stats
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
