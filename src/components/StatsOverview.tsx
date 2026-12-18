import { useMemo, useState } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import { SUBJECTS } from '../constants';
import type { StudySessionLog, SubjectCode } from '../types';
import { formatDurationHuman, getLocalDateString } from './StudyTimerCalendarView';
import type { SubjectSummary } from './HomeDashboard';

interface StatsOverviewProps {
  isDark: boolean;
  studyLogs: StudySessionLog[];
  globalStats: { doneCh: number; totalCh: number; pct: number; earnedMarks: number; totalMarks: number };
  getSubjectProgress: (id: SubjectCode) => SubjectSummary;
  onOpenSubject: (id: SubjectCode) => void;
}

const card =
  'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-2xl p-5';

type Range = 7 | 30 | 0;

/** Marks covered per subject and study time per subject, shown above the calendar on the Stats tab. */
export default function StatsOverview({
  isDark,
  studyLogs,
  globalStats,
  getSubjectProgress,
  onOpenSubject,
}: StatsOverviewProps) {
  const [range, setRange] = useState<Range>(7);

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
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-400" />
            Marks covered
          </h2>
          <span className="text-sm font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {globalStats.earnedMarks}/{globalStats.totalMarks}
          </span>
        </div>
        <div className="space-y-3.5">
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
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {st.earnedMarks}/{st.totalMarks}M · {st.n}/{st.total} ch
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: accent }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            Time by subject
          </h2>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 pitch:bg-zinc-900 text-xs">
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
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  range === r
                    ? 'bg-white dark:bg-(--bg-surface) pitch:bg-black text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {totalTime === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No study time logged in this period.</p>
        ) : (
          <div className="space-y-3.5">
            {SUBJECTS.map((s) => {
              const sec = timeBySubject[s.id];
              const accent = isDark ? s.darkAccent : s.lightAccent;
              return (
                <div key={s.id}>
                  <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDurationHuman(sec)} · {Math.round((sec / totalTime) * 100)}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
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
