/** The app's logo (a phoenix in a ring), as a rounded tile. Same artwork as the launcher icon. */
export default function AppMark({ className = 'w-8 h-8' }: { className?: string }) {
  return <img src="/app-mark.webp" alt="" aria-hidden="true" draggable={false} className={`object-cover select-none ${className}`} />;
}
