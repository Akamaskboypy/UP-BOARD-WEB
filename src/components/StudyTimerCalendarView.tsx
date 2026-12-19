import { useState, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { SUBJECTS } from '../constants';
import {
  PomodoroPhase,
  PomodoroPresetId,
  StudySessionLog,
  SubjectCode,
  TimerMode,
} from '../types';
import YearView from './YearView';
import ManualLogForm from './ManualLogForm';

export interface StudyTimerCalendarViewProps {
  darkMode: boolean;
  timerMode: TimerMode;
  onChangeTimerMode: (mode: TimerMode) => void;
  pomodoroPhase: PomodoroPhase;
  onChangePomodoroPhase: (phase: PomodoroPhase) => void;
  presetId: PomodoroPresetId;
  onChangePresetId: (preset: PomodoroPresetId) => void;
  customFocusMins: number;
  customBreakMins: number;
  onChangeCustomTimes: (focusMins: number, breakMins: number) => void;
  selectedSubject: SubjectCode;
  onChangeSelectedSubject: (subj: SubjectCode) => void;
  selectedChapter: string;
  onChangeSelectedChapter: (chapter: string) => void;
  isRunning: boolean;
  displaySeconds: number;
  targetSeconds: number;
  elapsedFocusSeconds: number;
  onStartPause: () => void;
  onResetTimer: () => void;
  onFinishAndLog: () => void;
  studyLogs: StudySessionLog[];
  onAddManualLog: (log: Omit<StudySessionLog, 'id' | 'completedAt'>) => void;
  onDeleteLog: (id: string) => void;
  readOnly?: boolean;
  /** Which part to show: the timer console, the stats and calendar, or both. */
  section?: 'timer' | 'stats' | 'all';
  /** Opens the full-screen focus mode (shown as a button next to the timer controls). */
  onOpenFocusMode?: () => void;
}

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatClockDigits(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationHuman(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s === 0) return '0m';
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  if (mins > 0) return `${mins}m`;
  return `${s}s`;
}

export default function StudyTimerCalendarView({
  darkMode,
  timerMode,
  onChangeTimerMode,
  pomodoroPhase,
  onChangePomodoroPhase,
  presetId,
  onChangePresetId,
  customFocusMins,
  customBreakMins,
  onChangeCustomTimes,
  selectedSubject,
  onChangeSelectedSubject,
  selectedChapter,
  onChangeSelectedChapter,
  isRunning,
  displaySeconds,
  targetSeconds,
  elapsedFocusSeconds,
  onStartPause,
  onResetTimer,
  onFinishAndLog,
  studyLogs,
  onAddManualLog,
  onDeleteLog,
  readOnly = false,
  section = 'all',
  onOpenFocusMode,
}: StudyTimerCalendarViewProps) {
  const todayStr = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Manual session log drawer state
  const [showManualForm, setShowManualForm] = useState(false);
  // Deleting a session takes two taps: the first turns the bin into a red "Delete?" button
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const askDelete = (id: string) => {
    setConfirmDeleteId(id);
    if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = window.setTimeout(() => setConfirmDeleteId(null), 4000);
  };

  // Aggregate logs by date (YYYY-MM-DD)
  const logsByDate = useMemo(() => {
    const map: Record<
      string,
      {
        totalSeconds: number;
        bySubject: Record<SubjectCode, number>;
        sessions: StudySessionLog[];
      }
    > = {};

    studyLogs.forEach((log) => {
      if (!map[log.date]) {
        map[log.date] = {
          totalSeconds: 0,
          bySubject: { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
          sessions: [],
        };
      }
      map[log.date].totalSeconds += log.durationSeconds;
      map[log.date].bySubject[log.subjectId] =
        (map[log.date].bySubject[log.subjectId] || 0) + log.durationSeconds;
      map[log.date].sessions.push(log);
    });

    return map;
  }, [studyLogs]);

  // Build Monthly Calendar Cells (Monday-first 7-column grid)
  const monthlyCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Convert JS Sunday=0..Saturday=6 to Monday=0..Sunday=6
    const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: {
      dateStr: string;
      dayNumber: number;
      inCurrentMonth: boolean;
      totalSeconds: number;
      bySubject: Record<SubjectCode, number>;
    }[] = [];

    // Leading days from previous month
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDate - i);
      const dStr = getLocalDateString(d);
      cells.push({
        dateStr: dStr,
        dayNumber: d.getDate(),
        inCurrentMonth: false,
        totalSeconds: logsByDate[dStr]?.totalSeconds || 0,
        bySubject: logsByDate[dStr]?.bySubject || { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const dStr = getLocalDateString(d);
      cells.push({
        dateStr: dStr,
        dayNumber: day,
        inCurrentMonth: true,
        totalSeconds: logsByDate[dStr]?.totalSeconds || 0,
        bySubject: logsByDate[dStr]?.bySubject || { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
      });
    }

    // Trailing days to complete 6 weeks (42 cells) or 5 weeks (35 cells)
    const targetCells = cells.length > 35 ? 42 : 35;
    let nextMonthDay = 1;
    while (cells.length < targetCells) {
      const d = new Date(year, month + 1, nextMonthDay++);
      const dStr = getLocalDateString(d);
      cells.push({
        dateStr: dStr,
        dayNumber: d.getDate(),
        inCurrentMonth: false,
        totalSeconds: logsByDate[dStr]?.totalSeconds || 0,
        bySubject: logsByDate[dStr]?.bySubject || { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
      });
    }

    return cells;
  }, [calendarMonth, logsByDate]);

  const currentMonthTotalSeconds = useMemo(() => {
    return monthlyCells
      .filter((c) => c.inCurrentMonth)
      .reduce((acc, c) => acc + c.totalSeconds, 0);
  }, [monthlyCells]);

  const selectedDayData = logsByDate[selectedDate] || {
    totalSeconds: 0,
    bySubject: { phy: 0, chem: 0, math: 0, eng: 0, hin: 0 },
    sessions: [],
  };

  const showStats = section !== 'timer';

  return (
    <div className="space-y-6">
      {showStats && (
        <>
          {/* Main Calendar + Daily Breakdown Multi-Pane Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left 8 Columns: Monthly Calendar Grid */}
            <div className="xl:col-span-8">
                <div className="bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-lg overflow-hidden">
                  {/* Calendar Header */}
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <h3 className="font-display font-bold text-sm md:text-base text-slate-900 dark:text-slate-100">
                        {calendarMonth.toLocaleDateString('en-US', {
                          month: 'long',
                          year: 'numeric',
                        })}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        · {formatDurationHuman(currentMonthTotalSeconds)} studied this month
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCalendarMonth(
                            new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                          )
                        }
                        aria-label="Previous month"
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                          setSelectedDate(todayStr);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCalendarMonth(
                            new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                          )
                        }
                        aria-label="Next month"
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Weekday Column Headers */}
                  <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 bg-slate-50/60 dark:bg-slate-900/50 pitch:bg-(--bg-inset) text-[11px] font-mono text-slate-500 dark:text-slate-400 text-center py-2">
                    <div>Mon</div>
                    <div>Tue</div>
                    <div>Wed</div>
                    <div>Thu</div>
                    <div>Fri</div>
                    <div>Sat</div>
                    <div>Sun</div>
                  </div>

                  {/* 7-Column Day Grid */}
                  <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80 pitch:divide-zinc-900">
                    {monthlyCells.map((cell) => {
                      const isToday = cell.dateStr === todayStr;
                      const isSelected = cell.dateStr === selectedDate;
                      const hasStudy = cell.totalSeconds > 0;

                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          onClick={() => setSelectedDate(cell.dateStr)}
                          className={`min-h-[78px] sm:min-h-[88px] p-2 flex flex-col justify-between text-left transition-colors cursor-pointer relative ${
                            !cell.inCurrentMonth
                              ? 'bg-slate-50/40 dark:bg-slate-950/30 pitch:bg-black/70 text-slate-400 dark:text-slate-600'
                              : 'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) text-slate-800 dark:text-slate-200'
                          } ${
                            isSelected
                              ? 'ring-2 ring-inset ring-blue-600 dark:ring-blue-400 bg-blue-50/20 dark:bg-blue-950/20 pitch:bg-blue-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 pitch:hover:bg-zinc-900/60'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                isToday
                                  ? 'font-bold text-blue-600 dark:text-blue-400 underline underline-offset-2'
                                  : 'font-medium'
                              }`}
                            >
                              {cell.dayNumber}
                            </span>

                            {hasStudy && (
                              <span className="text-[10px] font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                                {formatDurationHuman(cell.totalSeconds)}
                              </span>
                            )}
                          </div>

                          {/* Subject Breakdown Stacked Horizontal Bar inside the Day Cell */}
                          {hasStudy ? (
                            <div className="w-full space-y-1 mt-2">
                              <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900">
                                {SUBJECTS.map((s) => {
                                  const sec = cell.bySubject[s.id] || 0;
                                  if (sec <= 0) return null;
                                  const widthPct = Math.max(
                                    8,
                                    Math.round((sec / cell.totalSeconds) * 100)
                                  );
                                  return (
                                    <div
                                      key={s.id}
                                      style={{
                                        width: `${widthPct}%`,
                                        backgroundColor: darkMode ? s.darkAccent : s.lightAccent,
                                      }}
                                    />
                                  );
                                })}
                              </div>
                              <div className="hidden sm:flex items-center gap-1 text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                                {SUBJECTS.filter((s) => (cell.bySubject[s.id] || 0) > 0)
                                  .map((s) => s.label.slice(0, 3))
                                  .join(' · ')}
                              </div>
                            </div>
                          ) : (
                            <div className="text-[10px] font-mono text-slate-300 dark:text-slate-700 hidden sm:block">
                              —
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
            </div>

            {/* Right 4 Columns: Selected Date Inspector Panel */}
            <aside className="xl:col-span-4 xl:sticky xl:top-safe-20 space-y-4">
              <div className="bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-lg p-4 space-y-4">
                {/* Selected Date Header */}
                <div className="pb-3 border-b border-slate-100 dark:border-slate-800 pitch:border-zinc-900 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-slate-400 dark:text-slate-500">
                      {selectedDate === todayStr ? 'Today · Daily Study Log' : 'Selected Date Log'}
                    </div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                      {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </h3>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                      {formatDurationHuman(selectedDayData.totalSeconds)}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500">
                      {selectedDayData.sessions.length}{' '}
                      {selectedDayData.sessions.length === 1 ? 'session' : 'sessions'}
                    </div>
                  </div>
                </div>

                {/* Subject Breakdown for Selected Day */}
                {selectedDayData.totalSeconds > 0 && (
                  <div className="space-y-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 pitch:border-zinc-900">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Subject Time Breakdown
                    </div>
                    {SUBJECTS.map((s) => {
                      const sec = selectedDayData.bySubject[s.id] || 0;
                      if (sec <= 0) return null;
                      const pct = Math.round((sec / selectedDayData.totalSeconds) * 100);
                      const sAccent = darkMode ? s.darkAccent : s.lightAccent;

                      return (
                        <div key={s.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {s.name}
                            </span>
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {formatDurationHuman(sec)} · {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-200"
                              style={{ width: `${pct}%`, backgroundColor: sAccent }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Chronological Session List for Selected Day */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Logged Sessions
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => setShowManualForm(true)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        + Add entry
                      </button>
                    )}
                  </div>

                  {!readOnly && showManualForm && (
                    <ManualLogForm
                      key={selectedDate}
                      initialDate={selectedDate > todayStr ? todayStr : selectedDate}
                      initialSubject={selectedSubject}
                      maxDate={todayStr}
                      onSave={(log) => {
                        onAddManualLog(log);
                        setSelectedDate(log.date);
                        setShowManualForm(false);
                      }}
                      onCancel={() => setShowManualForm(false)}
                    />
                  )}

                  {selectedDayData.sessions.length === 0 ? (
                    <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-lg px-4">
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        No study sessions logged on this date
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        {readOnly
                          ? 'Select another highlighted date on the calendar to view recorded study sessions.'
                          : 'Use the Timer tab, or add a past session here.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 pitch:divide-zinc-900 max-h-80 overflow-y-auto -mx-4 px-4">
                      {selectedDayData.sessions
                        .slice()
                        .reverse()
                        .map((sess) => {
                          const subjObj =
                            SUBJECTS.find((s) => s.id === sess.subjectId) || SUBJECTS[0];
                          const sAccent = darkMode ? subjObj.darkAccent : subjObj.lightAccent;
                          const timeStr = new Date(sess.completedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          });

                          return (
                            <div
                              key={sess.id}
                              className="py-2.5 flex items-start justify-between gap-3 group"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  <span className="font-semibold" style={{ color: sAccent }}>
                                    {subjObj.name}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="capitalize">{sess.mode}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{timeStr}</span>
                                </div>
                                <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate mt-0.5">
                                  {sess.chapter || subjObj.name}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                  {formatDurationHuman(sess.durationSeconds)}
                                </span>
                                {!readOnly &&
                                  (confirmDeleteId === sess.id ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmDeleteId(null);
                                        onDeleteLog(sess.id);
                                      }}
                                      className="px-2 py-1 rounded-md bg-red-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete?
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => askDelete(sess.id)}
                                      title="Delete session log"
                                      aria-label="Delete session log"
                                      className="p-1.5 rounded-md text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ))}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* The whole study year (April to March), full width below the calendar and the day log */}
          <YearView
            studyLogs={studyLogs}
            selectedDate={selectedDate}
            isDark={darkMode}
            onSelectDate={(dateStr) => {
              setSelectedDate(dateStr);
              const [y, m] = dateStr.split('-').map(Number);
              setCalendarMonth(new Date(y, m - 1, 1));
            }}
          />
        </>
      )}
    </div>
  );
}
