/**
 * Haken im mintgrünen Kreis: steht überall für „enthalten“ und „erledigt“.
 * Rein dekorativ; die Bedeutung steht im Text.
 */
export default function Haken({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={`shrink-0 ${className}`} aria-hidden focusable="false">
      <circle cx="10" cy="10" r="10" fill="var(--color-mint-200)" />
      <path d="M5.9 10.4l2.7 2.7 5.6-6.1" stroke="var(--color-mint-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
