import { useMemo, useState } from 'react';
import { SUBJECTS, subjectStages } from '../constants';
import type { ProgressState, StudySessionLog, SubjectCode } from '../types';
import { formatDurationHuman, getLocalDateString } from '../time';
import type { SubjectSummary } from './HomeDashboard';

interface StatsOverviewProps {
  isDark: boolean;
  studyLogs: StudySessionLog[];
  globalStats: { doneCh: number; totalCh: number; pct: number; earnedMarks: number; totalMarks: number };
  getSubjectProgress: (id: SubjectCode) => SubjectSummary;
  onOpenSubject: (id: SubjectCode) => void;
  progress: ProgressState;
}

const card = 'card p-5 md:p-6';

type Range = 7 | 30 | 0;

/** Marks covered per subject and study time per subject, shown above the calendar on the Stats tab. */
export default function StatsOverview({
  isDark,
  studyLogs,
  globalStats,
  getSubjectProgress,
  onOpenSubject,
  progress,
}: StatsOverviewProps) {
  const [range, setRange] = useState<Range>(7);
  // Chapters done / revised / previous-year questions practised, across every subject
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

  const timeBySubject = useMemo(() => {
    let from = '';
    if (range) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - (range - 1));
      from = getLocalDateString(d);
    }
    const totals: Record<SubjectCode, number> = { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 };
    studyLogs.forEach((l) => {
      if (from && l.date < from) return;
      if (l.subjectId in totals) totals[l.subjectId] += Math.max(0, l.durationSeconds);
    });
    return totals;
  }, [studyLogs, range]);

  const maxTime = Math.max(1, ...Object.values(timeBySubject));
  const totalTime = Object.values(timeBySubject).reduce((a, b) => a + b, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Marks covered</h2>
          <span className="font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {globalStats.earnedMarks}
            <span className="text-sm font-medium text-slate-400 dark:text-slate-500">/{globalStats.totalMarks}</span>
          </span>
        </div>
        <div className="mt-1 mb-5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {stages.done}/{stages.total} chapters done · {stages.revised} revised · {stages.practised} PYQs practised
        </div>
        <div className="space-y-4">
          {SUBJECTS.map((s) => {
            const st = getSubjectProgress(s.id);
            const accent = isDark ? s.darkAccent : s.lightAccent;
            const pct = st.totalMarks ? (st.earnedMarks / st.totalMarks) * 100 : 0;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSubject(s.id)}
                className="w-full text-left cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                  <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:underline">{s.name}</span>
                  <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {st.earnedMarks}/{st.totalMarks}M · {st.n}/{st.total} ch
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${pct}%`, backgroundColor: accent }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Time by subject</h2>
          <div className="inline-flex p-1 rounded-full bg-slate-200/60 dark:bg-slate-800/50 pitch:bg-zinc-900 text-xs">
            {(
              [
                [7, '7 days'],
                [30, '30 days'],
                [0, 'All time'],
              ] as const
            ).map(([r, label]) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                aria-pressed={range === r}
                className={`h-7 px-3 rounded-full font-medium cursor-pointer transition-colors ${ range === r ? 'bg-(--bg-surface) text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200' }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {totalTime === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No study time logged in this period.</p>
        ) : (
          <div className="space-y-4">
            {SUBJECTS.map((s) => {
              const sec = timeBySubject[s.id];
              const accent = isDark ? s.darkAccent : s.lightAccent;
              return (
                <div key={s.id}>
                  <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                    <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {formatDurationHuman(sec)} · {Math.round((sec / totalTime) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${(sec / maxTime) * 100}%`, backgroundColor: accent }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
              Total {formatDurationHuman(totalTime)}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
