import { useState, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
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
import { formatDate } from '../format';
import { formatDurationHuman, getLocalDateString } from '../time';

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

  const navBtn =
    'press w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 cursor-pointer';

  return (
    <div className="space-y-6">
      {showStats && (
        <>
          {/* Month calendar, with the chosen day's sessions beside it */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 card overflow-hidden">
              <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                    {formatDate(calendarMonth, { month: 'long', year: 'numeric' }, 'en-US')}
                  </h3>
                  <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDurationHuman(currentMonthTotalSeconds)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                    aria-label="Previous month"
                    className={navBtn}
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
                    className="press h-9 px-3.5 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                    aria-label="Next month"
                    className={navBtn}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 px-3 text-[11px] font-medium text-slate-400 dark:text-slate-500 text-center pb-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 p-3 pt-1">
                {monthlyCells.map((cell) => {
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDate;
                  const hasStudy = cell.totalSeconds > 0;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      aria-pressed={isSelected}
                      className={`min-h-[64px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-xl flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-(--a-soft) ring-2 ring-inset ring-(--a)'
                          : hasStudy
                            ? 'bg-slate-100/70 dark:bg-slate-800/40 pitch:bg-zinc-900/70 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                            : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40 pitch:hover:bg-zinc-900/60'
                      } ${cell.inCurrentMonth ? 'text-slate-800 dark:text-slate-200' : 'text-slate-300 dark:text-slate-600'}`}
                    >
                      <span
                        className={`w-6 h-6 -m-0.5 rounded-full flex items-center justify-center text-xs tabular-nums ${
                          isToday ? 'bg-(--a) text-(--a-fg) font-bold' : 'font-medium'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {hasStudy && (
                        <span className="w-full space-y-1">
                          <span className="block text-[10px] sm:text-[11px] tabular-nums font-semibold text-slate-600 dark:text-slate-300 truncate">
                            {formatDurationHuman(cell.totalSeconds)}
                          </span>
                          <span className="h-1 w-full rounded-full overflow-hidden flex">
                            {SUBJECTS.map((s) => {
                              const sec = cell.bySubject[s.id] || 0;
                              if (sec <= 0) return null;
                              return (
                                <span
                                  key={s.id}
                                  style={{
                                    width: `${Math.max(8, Math.round((sec / cell.totalSeconds) * 100))}%`,
                                    backgroundColor: darkMode ? s.darkAccent : s.lightAccent,
                                  }}
                                />
                              );
                            })}
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* The chosen day: total, time per subject, and each session */}
            <aside className="lg:col-span-5 lg:sticky lg:top-safe-20 card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-(--a-text)">{selectedDate === todayStr ? 'Today' : 'Day'}</div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatDate(
                      new Date(`${selectedDate}T00:00:00`),
                      { weekday: 'long', month: 'short', day: 'numeric' },
                      'en-US'
                    )}
                  </h3>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
                    {formatDurationHuman(selectedDayData.totalSeconds)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedDayData.sessions.length} {selectedDayData.sessions.length === 1 ? 'session' : 'sessions'}
                  </div>
                </div>
              </div>

              {selectedDayData.totalSeconds > 0 && (
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900">
                    {SUBJECTS.map((s) => {
                      const sec = selectedDayData.bySubject[s.id] || 0;
                      if (sec <= 0) return null;
                      return (
                        <div
                          key={s.id}
                          style={{
                            width: `${(sec / selectedDayData.totalSeconds) * 100}%`,
                            backgroundColor: darkMode ? s.darkAccent : s.lightAccent,
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {SUBJECTS.map((s) => {
                      const sec = selectedDayData.bySubject[s.id] || 0;
                      if (sec <= 0) return null;
                      return (
                        <span key={s.id} className="inline-flex items-center gap-1.5 tabular-nums">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: darkMode ? s.darkAccent : s.lightAccent }} />
                          {s.name} {formatDurationHuman(sec)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">Sessions</span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setShowManualForm(true)}
                      className="press inline-flex items-center gap-1 h-8 px-3 -mr-2 rounded-full text-sm font-semibold text-(--a-text) hover:bg-(--a-soft) cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add entry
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
                  <div className="py-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/30 pitch:bg-zinc-950 px-4">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">Nothing logged on this day</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {readOnly ? 'Tap a day with time on it to see its sessions.' : 'Use the Timer, or add a past session here.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-(--line) max-h-80 overflow-y-auto -mx-5 px-5">
                    {selectedDayData.sessions
                      .slice()
                      .reverse()
                      .map((sess) => {
                        const subjObj = SUBJECTS.find((s) => s.id === sess.subjectId) || SUBJECTS[0];
                        const sAccent = darkMode ? subjObj.darkAccent : subjObj.lightAccent;
                        const timeStr = formatDate(new Date(sess.completedAt), { hour: '2-digit', minute: '2-digit' });
                        return (
                          <div key={sess.id} className="py-2.5 flex items-center justify-between gap-3 group">
                            <span className="w-1 self-stretch rounded-full shrink-0" style={{ backgroundColor: sAccent }} />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                {sess.chapter || subjObj.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {subjObj.name} · <span className="capitalize">{sess.mode}</span> · {timeStr}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm tabular-nums font-semibold text-slate-900 dark:text-slate-100">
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
                                    className="press h-8 px-3 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => askDelete(sess.id)}
                                    title="Delete session log"
                                    aria-label="Delete session log"
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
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
