import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Maximize2, Pause, Play, Plus, RotateCcw, SkipForward } from 'lucide-react';
import { SUBJECTS, chapterKey, unitLabel } from '../constants';
import type { ProgressState } from '../types';
import ManualLogForm from './ManualLogForm';
import TimerRing, { ringClockSize } from './TimerRing';
import type { StudyTimerCalendarViewProps } from './StudyTimerCalendarView';
import { formatClockDigits, formatDurationHuman, getLocalDateString } from '../time';
import { formatDate } from '../format';

export type FocusTimerViewProps = Omit<StudyTimerCalendarViewProps, 'section' | 'readOnly' | 'onDeleteLog' | 'onOpenFocusMode'> & {
  progress: ProgressState;
  onOpenFocusMode: () => void;
};

const GOAL_KEY = 'upboard_daily_goal_min';
const BREAK_COLOR = '#10B981';

const PRESETS = [
  { id: '25-5', focus: 25, rest: 5 },
  { id: '50-10', focus: 50, rest: 10 },
  { id: '90-15', focus: 90, rest: 15 },
] as const;

const PHASES = [
  { id: 'focus', label: 'Focus' },
  { id: 'shortBreak', label: 'Short break' },
  { id: 'longBreak', label: 'Long break' },
] as const;

const card =
  'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 rounded-2xl';
const sectionLabel = 'text-xs font-medium text-slate-500 dark:text-slate-400';
const segment = (on: boolean) =>
  `flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
    on
      ? 'bg-white dark:bg-slate-700 pitch:bg-zinc-800 text-slate-900 dark:text-white shadow-2xs'
      : 'text-slate-600 dark:text-slate-400 enabled:hover:text-slate-900 dark:enabled:hover:text-white'
  } enabled:cursor-pointer disabled:cursor-not-allowed`;
const segmentTrack = 'flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 pitch:bg-zinc-900';

/** The Timer tab: a big dial with the controls under it, the timer setup, and today's sessions. */
export default function FocusTimerView({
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
  progress,
  onOpenFocusMode,
}: FocusTimerViewProps) {
  const subject = SUBJECTS.find((s) => s.id === selectedSubject) || SUBJECTS[0];
  const accentOf = (s: (typeof SUBJECTS)[number]) => (darkMode ? s.darkAccent : s.lightAccent);
  const accent = accentOf(subject);
  const onAccent = darkMode ? '#000000' : '#FFFFFF';

  const isBreak = timerMode === 'pomodoro' && pomodoroPhase !== 'focus';
  const ringColor = isBreak ? BREAK_COLOR : accent;
  const hasFocusTime = elapsedFocusSeconds >= 1;
  // Changing the mode, length or phase restarts the timer, so it's locked while a session has time on it
  const locked = isRunning || hasFocusTime;
  const started = isRunning || (timerMode === 'pomodoro' ? displaySeconds < targetSeconds : displaySeconds > 0);

  const clock = formatClockDigits(displaySeconds);
  const ringProgress =
    timerMode === 'pomodoro'
      ? targetSeconds > 0
        ? (targetSeconds - displaySeconds) / targetSeconds
        : 0
      : (displaySeconds % 3600) / 3600; // the stopwatch ring goes round once an hour
  const phaseLabel =
    timerMode === 'stopwatch' ? 'Stopwatch' : PHASES.find((p) => p.id === pomodoroPhase)?.label || 'Focus';

  // Reset throws away unsaved focus time, so it asks first
  const [confirmReset, setConfirmReset] = useState(false);
  const confirmTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
  }, []);
  useEffect(() => {
    if (!hasFocusTime) setConfirmReset(false);
  }, [hasFocusTime]);
  const handleReset = () => {
    if (!hasFocusTime || confirmReset) {
      setConfirmReset(false);
      onResetTimer();
      return;
    }
    setConfirmReset(true);
    if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
    confirmTimer.current = window.setTimeout(() => setConfirmReset(false), 4000);
  };

  // Space starts and pauses the timer on a keyboard (not while typing or on a focused control)
  const startPauseRef = useRef(onStartPause);
  startPauseRef.current = onStartPause;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('input, select, textarea, button, [role="checkbox"], [contenteditable="true"]')) return;
      e.preventDefault();
      startPauseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Today
  const today = getLocalDateString();
  const todayLogs = useMemo(
    () => studyLogs.filter((l) => l.date === today).sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1)),
    [studyLogs, today]
  );
  const todaySeconds = todayLogs.reduce((a, l) => a + l.durationSeconds, 0);
  const goalMin = (() => {
    const n = Number(localStorage.getItem(GOAL_KEY));
    return Number.isFinite(n) && n > 0 ? n : 180;
  })();
  const withLive = todaySeconds + elapsedFocusSeconds;
  const [showForm, setShowForm] = useState(false);

  const chapterDone = (ch: string) => !!progress[chapterKey(subject.id, ch)];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* ---------------------------------------------------------------- dial */}
      <section className={`${card} lg:col-span-7 lg:sticky lg:top-safe-20 p-5 sm:p-6 flex flex-col items-center gap-5`}>
        {timerMode === 'pomodoro' ? (
          <div className={`${segmentTrack} w-full max-w-sm`} role="group" aria-label="Pomodoro phase">
            {PHASES.map((ph) => (
              <button
                key={ph.id}
                type="button"
                disabled={locked && pomodoroPhase !== ph.id}
                aria-pressed={pomodoroPhase === ph.id}
                onClick={() => onChangePomodoroPhase(ph.id)}
                className={`${segment(pomodoroPhase === ph.id)} disabled:opacity-40`}
              >
                {ph.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="h-11 flex items-center text-sm text-slate-500 dark:text-slate-400">
            Counts up until you finish
          </div>
        )}

        <TimerRing
          progress={ringProgress}
          color={ringColor}
          trackClassName="stroke-slate-200/70 dark:stroke-slate-800 pitch:stroke-zinc-900"
          className="w-full max-w-[17rem] sm:max-w-[19rem]"
        >
          <div className="text-[5.5cqw] font-medium tracking-wide" style={{ color: ringColor }}>
            {phaseLabel}
            {!isRunning && started && <span className="text-slate-400 dark:text-slate-500"> · paused</span>}
          </div>
          <div
            className={`font-mono font-bold tabular-nums leading-none tracking-tight text-slate-900 dark:text-slate-50 my-[2cqw] ${ringClockSize(clock)}`}
            role="timer"
            aria-label={`${phaseLabel} ${clock}`}
          >
            {clock}
          </div>
          <div className="max-w-[68%] min-w-0">
            <div className="text-[5.5cqw] font-semibold truncate" style={{ color: accent }}>
              {subject.name}
            </div>
            <div className="text-[4.5cqw] text-slate-500 dark:text-slate-400 truncate">
              {selectedChapter || 'Whole subject'}
            </div>
          </div>
        </TimerRing>

        {/* Controls: reset or skip break · start/pause · full screen */}
        <div className="flex items-center justify-center gap-5">
          {isBreak ? (
            <button
              type="button"
              onClick={() => onChangePomodoroPhase('focus')}
              aria-label="Skip break"
              title="Skip break"
              className="w-14 h-14 rounded-full border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReset}
              disabled={!started}
              aria-label={confirmReset ? `Discard ${formatDurationHuman(elapsedFocusSeconds)}?` : 'Reset timer'}
              title="Reset"
              className={`h-14 rounded-full inline-flex items-center justify-center gap-1.5 press cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                confirmReset
                  ? 'px-4 bg-red-600 text-white text-sm font-medium'
                  : 'w-14 border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-600 dark:text-slate-300 enabled:hover:bg-slate-50 dark:enabled:hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-5 h-5" />
              {confirmReset && <span>Discard {formatDurationHuman(elapsedFocusSeconds)}?</span>}
            </button>
          )}

          <button
            type="button"
            onClick={onStartPause}
            aria-label={isRunning ? 'Pause timer' : started ? 'Resume timer' : 'Start timer'}
            className="w-20 h-20 rounded-full inline-flex items-center justify-center shadow-lg shadow-slate-900/10 dark:shadow-black/30 press active:scale-90! cursor-pointer"
            style={{ backgroundColor: ringColor, color: onAccent }}
          >
            {isRunning ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
          </button>

          <button
            type="button"
            onClick={onOpenFocusMode}
            aria-label="Full screen focus mode"
            title="Full screen"
            className="w-14 h-14 rounded-full border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center press cursor-pointer"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
        </div>

        {(timerMode === 'stopwatch' || pomodoroPhase === 'focus') && hasFocusTime ? (
          <button
            type="button"
            onClick={onFinishAndLog}
            className="w-full max-w-sm h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer press animate-fade-in"
          >
            <Check className="w-4 h-4" />
            Finish &amp; save {formatDurationHuman(elapsedFocusSeconds)}
          </button>
        ) : (
          <p className="h-12 flex items-center text-xs text-slate-500 dark:text-slate-400 text-center">
            {isBreak
              ? 'Take a break. Stand up, drink some water.'
              : timerMode === 'pomodoro'
              ? 'The session saves itself when the timer ends.'
              : 'Tap finish when you stop to save the session.'}
          </p>
        )}
      </section>

      <div className="lg:col-span-5 space-y-5">
        {/* ---------------------------------------------------------------- setup */}
        <section className={`${card} p-5 space-y-5`}>
          <div className="space-y-2">
            <div className={sectionLabel}>Timer</div>
            <div className={segmentTrack} role="group" aria-label="Timer type">
              {(
                [
                  { id: 'pomodoro', label: 'Pomodoro' },
                  { id: 'stopwatch', label: 'Stopwatch' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={locked && timerMode !== m.id}
                  aria-pressed={timerMode === m.id}
                  onClick={() => onChangeTimerMode(m.id)}
                  className={`${segment(timerMode === m.id)} disabled:opacity-40`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {timerMode === 'pomodoro' && (
              <>
                <div className="grid grid-cols-4 gap-2 pt-1" role="group" aria-label="Session length">
                  {PRESETS.map((p) => {
                    const on = presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={locked && !on}
                        aria-pressed={on}
                        aria-label={`${p.focus} minutes focus, ${p.rest} minutes break`}
                        onClick={() => onChangePresetId(p.id)}
                        className={`rounded-xl border px-2 py-2.5 text-center transition-colors enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                          on
                            ? 'border-transparent ring-2'
                            : 'border-slate-200 dark:border-slate-700 pitch:border-zinc-800 enabled:hover:border-slate-300 dark:enabled:hover:border-slate-600'
                        }`}
                        style={on ? ({ '--tw-ring-color': accent } as React.CSSProperties) : undefined}
                      >
                        <div className="leading-none text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          <span className="font-display text-xl font-bold tabular-nums">{p.focus}</span>
                          <span className="text-xs font-medium"> min</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {p.rest} min break
                        </div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={locked && presetId !== 'custom'}
                    aria-pressed={presetId === 'custom'}
                    aria-label={`Custom: ${customFocusMins} minutes focus, ${customBreakMins} minutes break`}
                    onClick={() => onChangePresetId('custom')}
                    className={`rounded-xl border px-2 py-2.5 text-center transition-colors enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      presetId === 'custom'
                        ? 'border-transparent ring-2'
                        : 'border-slate-200 dark:border-slate-700 pitch:border-zinc-800 enabled:hover:border-slate-300 dark:enabled:hover:border-slate-600'
                    }`}
                    style={presetId === 'custom' ? ({ '--tw-ring-color': accent } as React.CSSProperties) : undefined}
                  >
                    <div className="font-display text-base font-bold text-slate-900 dark:text-slate-100 leading-5">Custom</div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {customFocusMins} + {customBreakMins} min
                    </div>
                  </button>
                </div>

                {presetId === 'custom' && (
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-2">
                      Focus
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={180}
                        aria-label="Custom focus minutes"
                        disabled={locked}
                        value={customFocusMins}
                        onChange={(e) =>
                          onChangeCustomTimes(Math.max(1, Math.min(180, Number(e.target.value) || 25)), customBreakMins)
                        }
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-white dark:bg-slate-900 pitch:bg-black font-mono tabular-nums disabled:opacity-50"
                      />
                      min
                    </label>
                    <label className="inline-flex items-center gap-2">
                      Break
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={60}
                        aria-label="Custom break minutes"
                        disabled={locked}
                        value={customBreakMins}
                        onChange={(e) =>
                          onChangeCustomTimes(customFocusMins, Math.max(1, Math.min(60, Number(e.target.value) || 5)))
                        }
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-white dark:bg-slate-900 pitch:bg-black font-mono tabular-nums disabled:opacity-50"
                      />
                      min
                    </label>
                  </div>
                )}
              </>
            )}

            {locked && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                Finish or reset this session to change the timer.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className={sectionLabel}>Subject</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
              {SUBJECTS.map((s) => {
                const on = s.id === selectedSubject;
                const a = accentOf(s);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChangeSelectedSubject(s.id)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                      on
                        ? 'border-transparent'
                        : 'border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                    style={on ? { backgroundColor: a, color: onAccent } : undefined}
                  >
                    {!on && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: a }} />}
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="timer-chapter-select" className={sectionLabel}>
              Chapter
            </label>
            <select
              id="timer-chapter-select"
              value={selectedChapter}
              onChange={(e) => onChangeSelectedChapter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-white dark:bg-slate-900 pitch:bg-black text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500"
            >
              <option value="">Whole subject ({subject.name})</option>
              {subject.data.map((u, i) => (
                <optgroup key={i} label={unitLabel(u, i)}>
                  {u.chapters.map((ch) => (
                    <option key={ch} value={ch}>
                      {chapterDone(ch) ? `✓ ${ch}` : ch}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </section>

        {/* ---------------------------------------------------------------- today */}
        <section className={`${card} p-5 space-y-4`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">Today</h2>
            <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{formatDurationHuman(withLive)}</span> of{' '}
              {formatDurationHuman(goalMin * 60)}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 pitch:bg-zinc-900 overflow-hidden flex">
            <div
              className="h-full bg-blue-500 dark:bg-blue-400"
              style={{ width: `${Math.min(100, (todaySeconds / (goalMin * 60)) * 100)}%` }}
            />
            {elapsedFocusSeconds > 0 && (
              <div
                className="h-full opacity-50"
                title="This session, not saved yet"
                style={{
                  width: `${Math.max(0, Math.min(100 - (todaySeconds / (goalMin * 60)) * 100, (elapsedFocusSeconds / (goalMin * 60)) * 100))}%`,
                  backgroundColor: accent,
                }}
              />
            )}
          </div>

          {todayLogs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No sessions saved yet today.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 pitch:divide-zinc-900 max-h-64 overflow-y-auto -mx-1 px-1">
              {todayLogs.map((l) => {
                const s = SUBJECTS.find((x) => x.id === l.subjectId) || SUBJECTS[0];
                return (
                  <li key={l.id} className="flex items-center gap-3 py-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accentOf(s) }} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-slate-800 dark:text-slate-200 truncate">{l.chapter || s.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {l.chapter ? `${s.name} · ` : ''}
                        {formatDate(new Date(l.completedAt), { hour: 'numeric', minute: '2-digit' })}
                        {l.mode === 'manual' ? ' · added' : ''}
                      </div>
                    </div>
                    <span className="text-sm font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                      {formatDurationHuman(l.durationSeconds)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {showForm ? (
            <ManualLogForm
              initialDate={today}
              initialSubject={selectedSubject}
              maxDate={today}
              onSave={(log) => {
                onAddManualLog(log);
                setShowForm(false);
              }}
              onCancel={() => setShowForm(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add a past session
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
