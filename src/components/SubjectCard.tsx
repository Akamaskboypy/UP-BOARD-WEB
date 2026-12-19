import { Check, ChevronDown, Play } from 'lucide-react';
import { ProgressState, SubjectData, SubjectCode } from '../types';
import { chapterKey, Stage, stageOf, unitLabel, unitProgress } from '../constants';

export interface SubjectCardProps {
  id?: string;
  unitIndex: number;
  subj: SubjectCode;
  data: SubjectData;
  visibleChapters: string[];
  progress: ProgressState;
  onToggle: (key: string) => void;
  /** Sets a done chapter's revision stage (1 done, 2 revised, 3 practised PYQs) */
  onSetStage?: (key: string, stage: Stage) => void;
  onBulkToggle: (keys: string[], targetState: boolean) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  accentColor: string;
  isHighlighted?: boolean;
  inheritedSection?: string;
  chapterStudySeconds?: Record<string, number>;
  onStartChapterFocus?: (subj: SubjectCode, chapter: string) => void;
  readOnly?: boolean;
}

function formatCompactDuration(seconds: number): string {
  if (!seconds || seconds < 60) return '';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export default function SubjectCard({
  id,
  unitIndex,
  subj,
  data,
  visibleChapters,
  progress,
  onToggle,
  onSetStage,
  onBulkToggle,
  isCollapsed,
  onToggleCollapse,
  accentColor,
  isHighlighted = false,
  inheritedSection,
  chapterStudySeconds = {},
  onStartChapterFocus,
  readOnly = false,
}: SubjectCardProps) {
  const getChapKey = (chapter: string) => chapterKey(subj, chapter);

  const allUnitKeys = data.chapters.map(getChapKey);
  const { done: completedInUnit, total: totalInUnit } = unitProgress(subj, data, progress);
  const isAllCompleted = totalInUnit > 0 && completedInUnit === totalInUnit;

  // Extract clean unit label & primary title
  const rawUnitLabel = data.unit ? data.unit.split(' — ')[0] : `Section ${String(unitIndex + 1).padStart(2, '0')}`;
  const unitSubTitle = unitLabel(data, unitIndex);

  // Build unboxed inline metadata items (Zero-Pill Discipline)
  const metaParts: string[] = [rawUnitLabel];
  if (inheritedSection) {
    metaParts.push(inheritedSection.replace(/\s*\(\d+\s*Marks\)/i, ''));
  }
  if (data.branch) {
    metaParts.push(`${data.branch} Chemistry`);
  }
  if (typeof data.marks === 'number') {
    metaParts.push(`${data.marks} Marks`);
  }

  return (
    <section
      id={id}
      className={`bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border transition-colors duration-150 rounded-lg overflow-hidden ${
        isHighlighted
          ? 'border-blue-500 dark:border-blue-400 ring-1 ring-blue-500/30'
          : 'border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90'
      }`}
    >
      {/* Unit Header Bar */}
      <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-900/60 pitch:bg-(--bg-inset) border-b border-slate-200/80 dark:border-slate-800/80 pitch:border-zinc-800/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand unit' : 'Collapse unit'}
            className="mt-0.5 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors cursor-pointer shrink-0"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ease-(--ease-snappy) ${isCollapsed ? '-rotate-90' : ''}`}
            />
          </button>

          <div className="min-w-0 flex-1">
            {/* Unboxed inline metadata row with typographic separators */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {metaParts.map((part, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span aria-hidden="true" className="text-slate-300 dark:text-slate-600 pitch:text-zinc-700">·</span>}
                  <span className={idx === metaParts.length - 1 && typeof data.marks === 'number' ? 'font-medium text-slate-700 dark:text-slate-300' : ''}>
                    {part}
                  </span>
                </span>
              ))}
            </div>

            {/* Unit Headline */}
            <h3
              onClick={onToggleCollapse}
              className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate cursor-pointer select-none"
            >
              {unitSubTitle}
            </h3>

            {data.note && (
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {data.note}
              </p>
            )}
          </div>
        </div>

        {/* Right Controls: Tabular Progress + Bulk Unit Action (hidden in readOnly Parent View) */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {completedInUnit}/{totalInUnit} done
          </span>

          {!readOnly && !data.pickOne && (
            <button
              type="button"
              onClick={() => onBulkToggle(allUnitKeys, !isAllCompleted)}
              className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-white dark:bg-slate-800 pitch:bg-zinc-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 pitch:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAllCompleted ? 'Reset Unit' : 'Complete Unit'}
            </button>
          )}
        </div>
      </div>

      {/* Slim 2px Unit Progress Line */}
      <div className="h-[2px] w-full bg-slate-100 dark:bg-slate-800/80 pitch:bg-zinc-900 overflow-hidden">
        <div
          className="h-full transition-[width] duration-300 ease-(--ease-snappy)"
          style={{
            width: `${totalInUnit ? Math.round((completedInUnit / totalInUnit) * 100) : 0}%`,
            backgroundColor: accentColor,
          }}
        />
      </div>

      {/* High-Density Chapter Rows */}
      {!isCollapsed && (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/70 pitch:divide-zinc-900 animate-fade-in">
          {visibleChapters.map((ch) => {
            const k = getChapKey(ch);
            const stage = stageOf(progress[k]);
            const isChecked = stage > 0;
            const originalIndex = data.chapters.indexOf(ch) + 1;
            const detail = data.details?.[ch];
            const loggedTimeLabel = formatCompactDuration(chapterStudySeconds[`${subj}::${ch}`] || 0);

            const name = (
              <span className="flex min-w-0 flex-1 items-baseline gap-2">
                <span
                  className={`truncate shrink-0 max-w-full font-normal transition-colors ${
                    isChecked ? 'text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {ch}
                </span>
                {detail && (
                  <span title={detail} className="min-w-0 truncate text-xs text-slate-400 dark:text-slate-500">
                    {detail}
                  </span>
                )}
              </span>
            );
            const index = (
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 w-6 shrink-0">
                {String(originalIndex).padStart(2, '0')}
              </span>
            );
            const time = loggedTimeLabel && (
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                {loggedTimeLabel}
              </span>
            );

            if (readOnly) {
              return (
                <div key={k} className="flex items-center justify-between gap-4 px-4 min-h-[42px] py-2 text-sm">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {index}
                    {name}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    {time}
                    {isChecked && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        {stage === 3 ? 'PYQs done' : stage === 2 ? 'Revised' : 'Done'}
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            const stageChip = (label: string, title: string, on: boolean, next: Stage) => (
              <button
                type="button"
                aria-pressed={on}
                title={title}
                onClick={(e) => {
                  e.stopPropagation();
                  onSetStage?.(k, next);
                }}
                // The before: layer stretches the tap area to the row's height, so a near miss doesn't untick the chapter
                className={`relative before:absolute before:-inset-y-3 before:-inset-x-1 px-2 py-0.5 rounded-full border text-[11px] font-medium inline-flex items-center gap-1 press cursor-pointer whitespace-nowrap ${
                  on
                    ? 'border-transparent text-white dark:text-slate-950'
                    : 'border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-500 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
                style={on ? { backgroundColor: accentColor } : undefined}
              >
                {on && <Check className="w-3 h-3 stroke-[3]" />}
                {label}
              </button>
            );

            return (
              <div
                key={k}
                onClick={() => onToggle(k)}
                role="checkbox"
                aria-checked={isChecked}
                aria-label={ch}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onToggle(k);
                  }
                }}
                className={`group flex items-center justify-between gap-3 px-4 min-h-[44px] py-1.5 text-sm transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-slate-800/60 pitch:focus-visible:bg-zinc-900 ${
                  isChecked
                    ? 'bg-slate-50/40 dark:bg-slate-900/30 pitch:bg-zinc-950/60'
                    : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40 pitch:hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* Checkbox: done / not done */}
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border transition-[background-color,border-color,scale] duration-150 group-active:scale-90 shrink-0 ${
                      isChecked
                        ? 'border-transparent text-white dark:text-slate-950'
                        : 'border-slate-300 dark:border-slate-600 pitch:border-zinc-700 bg-white dark:bg-slate-900 pitch:bg-black group-hover:border-slate-400 dark:group-hover:border-slate-500 pitch:group-hover:border-zinc-500'
                    }`}
                    style={{ backgroundColor: isChecked ? accentColor : undefined }}
                  >
                    {isChecked && <Check className="w-3 h-3 stroke-[3] animate-check-in" />}
                  </span>
                  {index}
                  {name}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {time}
                  {/* Revision steps, once the chapter is done */}
                  {isChecked && onSetStage && (
                    <>
                      {stageChip('Revised', 'Mark as revised', stage >= 2, stage >= 2 ? 1 : 2)}
                      {stageChip('PYQs', 'Practised previous-year questions', stage >= 3, stage >= 3 ? 2 : 3)}
                    </>
                  )}
                  {onStartChapterFocus && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartChapterFocus(subj, ch);
                      }}
                      title={`Start focus timer for ${ch}`}
                      aria-label={`Start focus timer for ${ch}`}
                      className="p-1.5 rounded-md text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
