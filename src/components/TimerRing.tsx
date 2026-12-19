import { useEffect, useRef, type ReactNode } from 'react';

interface TimerRingProps {
  /** 0..1 */
  progress: number;
  color: string;
  /** Class for the empty track, e.g. stroke-slate-200 */
  trackClassName: string;
  /** Stroke width in a 100-unit box */
  strokeWidth?: number;
  children?: ReactNode;
  className?: string;
}

/**
 * A square ring that fills its width, with content centred inside. It is a size container,
 * so text inside can use cqw units to scale with the ring.
 */
export default function TimerRing({ progress, color, trackClassName, strokeWidth = 3.5, children, className = '' }: TimerRingProps) {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const r = 50 - strokeWidth / 2 - 1;
  // Each second moves the arc by a pixel or less, so only visible jumps (start, reset, a new phase) are
  // animated: animating every tick would redraw the ring on every frame for as long as the timer runs
  const prev = useRef(p);
  const animateUntil = useRef(0);
  if (Math.abs(p - prev.current) > 0.02) animateUntil.current = Date.now() + 500;
  const jump = Date.now() < animateUntil.current; // keeps a running sweep going if something else re-renders
  useEffect(() => {
    prev.current = p;
  }, [p]);
  return (
    <div className={`@container relative aspect-square ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth={strokeWidth} className={trackClassName} />
        {p > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 * (1 - p)}
            style={{ transition: jump ? 'stroke-dashoffset 450ms cubic-bezier(0.2, 0.8, 0.2, 1), stroke 300ms' : 'stroke 300ms' }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Clock font size that fits inside a TimerRing: MM:SS gets bigger digits than HH:MM:SS */
export function ringClockSize(clock: string): string {
  return clock.length > 5 ? 'text-[15cqw]' : 'text-[22cqw]';
}
