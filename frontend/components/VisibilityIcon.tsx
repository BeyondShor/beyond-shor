/** Marks a value as private (padlock) or public (globe). Decorative; the caller labels it. */
export default function VisibilityIcon({ isPrivate, className = '' }: { isPrivate: boolean; className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      {isPrivate ? (
        <>
          <rect x="3" y="7" width="10" height="7" rx="1.5" />
          <path d="M5.5 7V4.75a2.5 2.5 0 0 1 5 0V7" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6" />
          <path d="M2 8h12M8 2c2 1.8 2.8 3.8 2.8 6S10 12.2 8 14c-2-1.8-2.8-3.8-2.8-6S6 3.8 8 2Z" />
        </>
      )}
    </svg>
  );
}
