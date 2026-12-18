import { useEffect } from 'react';
import { Check, Minimize2, Pause, Play } from 'lucide-react';
import { setFocusSystemUi } from '../native';

interface FocusModeOverlayProps {
  open: boolean;
  onClose: () => void;
  clock: string;
  phaseLabel: string;
  subjectName: string;
  chapter: string;
  accent: string;
  isRunning: boolean;
  canFinish: boolean;
  /** 0..1 progress through a Pomodoro phase, or null for the stopwatch */
  progress: number | null;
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
  isRunning,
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

  const pct = progress === null ? null : Math.max(0, Math.min(1, progress));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Focus mode"
      className="fixed inset-0 z-[60] bg-(--focus-bg) text-slate-100 flex flex-col select-none pt-safe pb-safe"
    >
      <div className="flex items-center justify-between px-6 pt-6">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500">{todayLabel}</div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-800 text-sm text-slate-300 hover:bg-slate-900 cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
          <span>Exit focus</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: accent }}>
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
          <span>{phaseLabel}</span>
          {!isRunning && <span className="text-slate-500">· paused</span>}
        </div>

        <div
          className="font-mono font-bold tabular-nums leading-none tracking-tight text-[clamp(4.5rem,min(24vw,32vh),15rem)]"
          aria-live="off"
        >
          {clock}
        </div>

        <div className="max-w-xl">
          <div className="font-display text-xl md:text-2xl font-semibold text-slate-200">{subjectName}</div>
          {chapter && <div className="mt-1 text-sm md:text-base text-slate-400 line-clamp-2">{chapter}</div>}
        </div>

        {pct !== null && (
          <div className="w-full max-w-md h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${pct * 100}%`, backgroundColor: accent }}
            />
          </div>
        )}

        <div className="flex items-center gap-4 pt-2">
          <button
            type="button"
            onClick={onStartPause}
            aria-label={isRunning ? 'Pause timer' : 'Start timer'}
            className="w-20 h-20 rounded-full bg-white text-slate-950 inline-flex items-center justify-center hover:bg-slate-200 active:scale-95 transition cursor-pointer"
          >
            {isRunning ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
          </button>
          {canFinish && (
            <button
              type="button"
              onClick={onFinish}
              className="h-14 px-6 rounded-full bg-emerald-600 text-white text-base font-medium inline-flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
            >
              <Check className="w-5 h-5" />
              <span>Finish & save</span>
            </button>
          )}
        </div>
      </div>

      <div className="pb-6 text-center text-xs text-slate-600">
        The screen stays on while focus mode is open.
      </div>
    </div>
  );
}
