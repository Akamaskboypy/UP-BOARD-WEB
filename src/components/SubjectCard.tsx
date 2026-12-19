import { Check, CheckCheck, ChevronDown, Play } from 'lucide-react';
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

  // "Unit 3 · Section A · 8 marks"
  const rawUnitLabel = data.unit ? data.unit.split(' — ')[0] : `Section ${String(unitIndex + 1).padStart(2, '0')}`;
  const unitSubTitle = unitLabel(data, unitIndex);
  const metaParts: string[] = [rawUnitLabel];
  if (inheritedSection) metaParts.push(inheritedSection.replace(/\s*\(\d+\s*Marks\)/i, ''));
  if (data.branch) metaParts.push(`${data.branch} Chemistry`);
  if (typeof data.marks === 'number') metaParts.push(`${data.marks} marks`);
  const unitPct = totalInUnit ? completedInUnit / totalInUnit : 0;

  return (
    <section
      id={id}
      className={`card overflow-hidden transition-[box-shadow,border-color] duration-300 ${
        isHighlighted ? 'border-(--a)! ring-4 ring-(--a-soft)' : ''
      }`}
    >
      {/* Unit header: tap anywhere to fold the chapters away */}
      <div className="flex items-center gap-3 pl-4 pr-3 py-3.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${unitSubTitle}`}
          className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer select-none"
        >
          {/* Unit progress: a ring that fills, then a tick */}
          <span className="relative w-9 h-9 shrink-0 flex items-center justify-center">
            {isAllCompleted ? (
              <span className="w-9 h-9 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: accentColor }}>
                <Check className="w-4.5 h-4.5 stroke-[3] animate-check-in" />
              </span>
            ) : (
              <>
                <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
                  <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" className="stroke-slate-100 dark:stroke-slate-800 pitch:stroke-zinc-900" />
                  {unitPct > 0 && (
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={97.4}
                      strokeDashoffset={97.4 * (1 - unitPct)}
                      style={{ stroke: accentColor, transition: 'stroke-dashoffset 300ms var(--ease-snappy)' }}
                    />
                  )}
                </svg>
                <span className="text-[10px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                  {completedInUnit}/{totalInUnit}
                </span>
              </>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <h3 className="font-display text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100 truncate">
              {unitSubTitle}
            </h3>
            <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{metaParts.join(' · ')}</span>
          </span>
        </button>

        {!readOnly && !data.pickOne && !isCollapsed && (
          <button
            type="button"
            onClick={() => onBulkToggle(allUnitKeys, !isAllCompleted)}
            title={isAllCompleted ? 'Untick every chapter in this unit' : 'Tick every chapter in this unit'}
            className="press shrink-0 h-8 px-3 rounded-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 hover:text-slate-800 dark:hover:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            {isAllCompleted ? 'Untick all' : 'Tick all'}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          tabIndex={-1}
          aria-hidden="true"
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 cursor-pointer"
        >
          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ease-(--ease-snappy) ${isCollapsed ? '-rotate-90' : ''}`} />
        </button>
      </div>
      {data.note && !isCollapsed && (
        <p className="-mt-1.5 px-4 pb-3 pl-[66px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">{data.note}</p>
      )}

      {/* High-Density Chapter Rows */}
      {!isCollapsed && (
        <div className="border-t border-(--line) divide-y divide-(--line) animate-fade-in">
          {visibleChapters.map((ch) => {
            const k = getChapKey(ch);
            const stage = stageOf(progress[k]);
            const isChecked = stage > 0;
            const detail = data.details?.[ch];
            const loggedTimeLabel = formatCompactDuration(chapterStudySeconds[`${subj}::${ch}`] || 0);

            const name = (
              <span className="flex min-w-0 flex-1 items-baseline gap-2">
                <span
                  className={`truncate shrink-0 max-w-full font-normal transition-colors ${ isChecked ? 'text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200' }`}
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
            const time = loggedTimeLabel && (
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                {loggedTimeLabel}
              </span>
            );

            if (readOnly) {
              return (
                <div key={k} className="flex items-center justify-between gap-4 px-4 min-h-[46px] py-2 text-sm">
                  <div className="flex items-center gap-3 min-w-0 flex-1 pl-12">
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
                className={`relative before:absolute before:-inset-y-3 before:-inset-x-1 h-6 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 press cursor-pointer whitespace-nowrap ${ on ? 'border-transparent' : 'border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-500 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500' }`}
                style={on ? { color: accentColor, backgroundColor: `color-mix(in oklab, ${accentColor} 14%, transparent)` } : undefined}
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
                className="group flex items-center justify-between gap-3 pl-4 pr-3 min-h-[48px] py-1.5 text-sm transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-slate-800/60 pitch:focus-visible:bg-zinc-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 pitch:hover:bg-zinc-900/60 active:bg-slate-100/80 dark:active:bg-slate-800/50"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Checkbox: done / not done, lined up under the unit's ring */}
                  <span className="w-9 flex justify-center shrink-0">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border-[1.5px] transition-[background-color,border-color,scale] duration-150 group-active:scale-90 ${ isChecked ? 'border-transparent text-white' : 'border-slate-300 dark:border-slate-600 pitch:border-zinc-700 group-hover:border-slate-400 dark:group-hover:border-slate-500 pitch:group-hover:border-zinc-500' }`}
                      style={{ backgroundColor: isChecked ? accentColor : undefined }}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3] animate-check-in" />}
                    </span>
                  </span>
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
                      className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-(--a-text) hover:bg-(--a-soft) transition-colors cursor-pointer"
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
