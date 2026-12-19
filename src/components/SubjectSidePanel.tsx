import { ArrowUpRight, CalendarClock, Layers } from 'lucide-react';
import { SubjectConfig, unitLabel, unitProgress } from '../constants';
import { REVISION_DAYS, paceLabel, shortDate, subjectPlan } from '../plan';
import { ProgressState } from '../types';

interface SubjectSidePanelProps {
  subject: SubjectConfig;
  progress: ProgressState;
  accentColor: string;
  onJumpToUnit: (unitIdx: number) => void;
}

const panel =
  'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-lg p-4';

interface Group {
  name: string;
  doneMarks: number;
  totalMarks: number;
  doneCh: number;
  totalCh: number;
}

/**
 * Marks by part of the paper, for subjects that have parts: Chemistry's three branches, and the
 * sections of the Physics and Hindi papers. Other subjects return nothing (each unit card already
 * shows its own marks).
 */
function paperGroups(subject: SubjectConfig, progress: ProgressState): Group[] {
  const units = subject.data.map((d) => {
    const { done, total } = unitProgress(subject.id, d, progress);
    const marks = d.marks || 0;
    return { branch: d.branch, sec: d.sec, done, total, marks, earned: total > 0 ? (done / total) * marks : 0 };
  });
  const sum = (list: typeof units, name: string): Group => ({
    name,
    doneMarks: Math.round(list.reduce((s, u) => s + u.earned, 0)),
    totalMarks: list.reduce((s, u) => s + u.marks, 0),
    doneCh: list.reduce((s, u) => s + u.done, 0),
    totalCh: list.reduce((s, u) => s + u.total, 0),
  });

  if (subject.id === 'chem') {
    return (['Physical', 'Inorganic', 'Organic'] as const).map((b) =>
      sum(
        units.filter((u) => u.branch === b),
        `${b} Chemistry`
      )
    );
  }
  if (subject.data[0]?.sec) {
    // A unit without its own section heading belongs to the one above it
    const bySec = new Map<string, typeof units>();
    let current = '';
    units.forEach((u) => {
      if (u.sec) current = u.sec.replace(/\s*\(\d+\s*Marks\)/i, '');
      bySec.set(current, [...(bySec.get(current) || []), u]);
    });
    return [...bySec].map(([name, list]) => sum(list, name));
  }
  return [];
}

export default function SubjectSidePanel({ subject, progress, accentColor, onJumpToUnit }: SubjectSidePanelProps) {
  const plan = subjectPlan(subject, progress);
  const groups = paperGroups(subject, progress);
  const examDate = new Date(`${subject.examDate}T12:00:00`);

  // The unfinished unit with the most marks, to suggest as the next thing to study
  const next = subject.data
    .map((d, idx) => ({ idx, d, ...unitProgress(subject.id, d, progress) }))
    .filter((u) => u.total > 0 && u.done < u.total && (u.d.marks || 0) > 0)
    .sort((a, b) => (b.d.marks || 0) - (a.d.marks || 0) || a.total - a.done - (b.total - b.done))[0];

  const past = plan.daysLeft < 0;
  let paceText: string;
  if (past) paceText = 'This exam is over.';
  else if (plan.left === 0)
    paceText =
      plan.toRevise > 0
        ? `Every chapter is done. ${plan.toRevise} still to revise.`
        : 'Every chapter is done and revised.';
  else if (plan.daysToFinish > 0)
    paceText = `${paceLabel(plan.perDay)} finishes the ${plan.left} left by ${shortDate(plan.finishBy)}, a week before the exam.`;
  else paceText = `Revision week. ${plan.left} left: ${paceLabel(plan.perDay)} gets them done before the exam.`;

  return (
    <aside className="space-y-4">
      <section className={panel}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
            <span>Exam plan</span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">{shortDate(examDate)}</span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {past ? 'Done' : plan.daysLeft === 0 ? 'Today' : plan.daysLeft}
          </span>
          {!past && plan.daysLeft > 0 && (
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {plan.daysLeft === 1 ? 'day' : 'days'} to the exam
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{paceText}</p>

        {!past && plan.left > 0 && plan.daysToFinish > 0 && plan.toRevise > 0 && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {plan.toRevise} done chapter{plan.toRevise === 1 ? '' : 's'} still to revise in the last {REVISION_DAYS} days.
          </p>
        )}

        {next && !past && (
          <button
            type="button"
            onClick={() => onJumpToUnit(next.idx)}
            className="mt-3 -mx-4 -mb-4 w-[calc(100%+2rem)] px-4 py-3 border-t border-slate-100 dark:border-slate-800 pitch:border-zinc-900 rounded-b-lg text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 pitch:hover:bg-zinc-900/60 transition-colors group cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Most marks still open</div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                {unitLabel(next.d, next.idx)}
              </div>
              <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {next.total - next.done} of {next.total} chapters left
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm font-mono tabular-nums font-semibold" style={{ color: accentColor }}>
                {next.d.marks}M
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </button>
        )}
      </section>

      {groups.length > 0 && (
        <section className={panel}>
          <div className="flex items-center gap-1.5 mb-3">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Marks by section</h3>
          </div>
          <div className="space-y-3">
            {groups.map((g) => {
              const pct = g.totalMarks > 0 ? (g.doneMarks / g.totalMarks) * 100 : 0;
              return (
                <div key={g.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{g.name}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {g.doneMarks}/{g.totalMarks}M · {g.doneCh}/{g.totalCh} ch
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-200 rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: accentColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </aside>
  );
}
