/** A C drawn as the thread: a line that joins a fact to the text that uses it. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden className={`shrink-0 fill-none stroke-current stroke-[2.75] ${className}`}>
      <path d="M21 5.5A11 11 0 1 0 19 23.8" />
      <circle cx="21.5" cy="6" r="4" className="fill-marigold stroke-none" />
      <circle cx="21.5" cy="22" r="3" />
    </svg>
  );
}
