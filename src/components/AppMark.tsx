import { useId } from 'react';

/** The app's mark: a study-progress ring around an open book (same drawing as the launcher icon). */
export default function AppMark({ className = 'w-8 h-8', tile = true }: { className?: string; tile?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="22 22 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="29" y1="29" x2="79" y2="79">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset="1" stopColor="#3B82F6" />
        </linearGradient>
      </defs>
      {tile && <rect x="22" y="22" width="64" height="64" rx="14" fill="#0B0F17" />}
      <circle cx="54" cy="54" r="25" fill="none" stroke="#1E293B" strokeWidth="7" />
      <path d="M54 29A25 25 0 1 1 29.443 58.685" fill="none" stroke={`url(#${id})`} strokeWidth="7" strokeLinecap="round" />
      <path
        d="M53.2 47.1C49.6 44.8 45.6 44.2 41.5 44.9V62.1C45.6 61.4 49.6 62 53.2 64.3Z M54.8 47.1C58.4 44.8 62.4 44.2 66.5 44.9V62.1C62.4 61.4 58.4 62 54.8 64.3Z"
        fill="#F1F5F9"
      />
    </svg>
  );
}
