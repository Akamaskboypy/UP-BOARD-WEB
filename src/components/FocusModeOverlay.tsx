import { useEffect } from 'react';
import { Check, Minimize2, Pause, Play } from 'lucide-react';
import { setFocusSystemUi } from '../native';
import TimerRing, { ringClockSize } from './TimerRing';

interface FocusModeOverlayProps {
  open: boolean;
  onClose: () => void;
  clock: string;
  phaseLabel: string;
  subjectName: string;
  chapter: string;
  /** Subject colour (for a dark background) */
  accent: string;
  /** Ring colour: the subject colour, or green during a break */
  ringColor: string;
  isRunning: boolean;
  /** The timer has time on it (so a paused timer shows "paused") */
  started: boolean;
  canFinish: boolean;
  /** 0..1 through a Pomodoro phase, or through the current hour for the stopwatch */
  progress: number;
  todayLabel: string;
  onStartPause: () => void;
  onFinish: () => void;
}

type WakeLockSentinelLike = { release: () => Promise<void> };

/** Distraction-free full-screen timer. Keeps the screen awake and hides the system bars in the app. */
export default function FocusModeOverlay({
  open,
  onClose,
  clock,
  phaseLabel,
  subjectName,
  chapter,
  accent,
  ringColor,
  isRunning,
  started,
  canFinish,
  progress,
  todayLabel,
  onStartPause,
  onFinish,
}: FocusModeOverlayProps) {
  useEffect(() => {
    if (!open) return;
    setFocusSystemUi(true);

    // Website: keep the screen on with the Screen Wake Lock API where available
    let lock: WakeLockSentinelLike | null = null;
    let released = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    const requestLock = () => {
      if (!nav.wakeLock || document.visibilityState !== 'visible') return;
      nav.wakeLock
        .request('screen')
        .then((l) => {
          if (released) l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    };
    requestLock();
    document.addEventListener('visibilitychange', requestLock);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', requestLock);
      lock?.release().catch(() => {});
      setFocusSystemUi(false);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Focus mode"
      // Always dark, whatever the app is set to, so its glass is the dark kind
      className="dark fixed inset-0 z-[60] bg-(--focus-bg) text-slate-100 flex flex-col select-none pt-safe pb-safe animate-fade-in"
    >
      <div className="flex items-center justify-between gap-4 px-6 pt-5">
        <div className="text-xs tabular-nums uppercase tracking-[0.2em] text-slate-500">{todayLabel}</div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full btn-glass text-sm text-slate-200 cursor-pointer press"
        >
          <Minimize2 className="w-4 h-4" />
          <span>Exit focus</span>
        </button>
      </div>

      {/* Ring above the controls in portrait, beside them in landscape */}
      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row items-center justify-center gap-8 landscape:gap-[6vw] px-6 py-4">
        <TimerRing
          progress={progress}
          color={ringColor}
          trackClassName="stroke-white/[0.08]"
          strokeWidth={2.5}
          className="w-[min(80vw,48vh)] landscape:w-[min(70vh,44vw)] shrink-0"
        >
          <div className="text-[5cqw] font-medium tracking-wide" style={{ color: ringColor }}>
            {phaseLabel}
            {!isRunning && started && <span className="text-slate-500"> · paused</span>}
          </div>
          <div
            className={`mt-[2cqw] tabular-nums font-bold leading-none tracking-tight ${ringClockSize(clock)}`}
            aria-live="off"
          >
            {clock}
          </div>
        </TimerRing>

        <div className="flex flex-col items-center landscape:items-start gap-7 text-center landscape:text-left max-w-md min-w-0">
          <div className="min-w-0 max-w-full">
            <div className="font-display text-2xl md:text-3xl font-semibold" style={{ color: accent }}>
              {subjectName}
            </div>
            <div className="mt-1 text-base md:text-lg text-slate-400 line-clamp-2">{chapter || 'Whole subject'}</div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onStartPause}
              aria-label={isRunning ? 'Pause timer' : 'Start timer'}
              className="w-20 h-20 rounded-full glass-orb text-slate-950 inline-flex items-center justify-center press active:scale-90! cursor-pointer"
              style={{ backgroundColor: ringColor }}
            >
              {isRunning ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
            </button>
            {canFinish && (
              <button
                type="button"
                onClick={onFinish}
                className="h-14 px-6 rounded-full btn-glass text-white text-base font-medium inline-flex items-center gap-2 press cursor-pointer"
              >
                <Check className="w-5 h-5 text-emerald-400" />
                <span>Finish &amp; save</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pb-5 text-center text-xs text-slate-600">The screen stays on while focus mode is open.</div>
    </div>
  );
}
