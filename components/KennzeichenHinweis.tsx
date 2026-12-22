import { KENNZEICHEN_HINWEIS, ZEIT } from "@/lib/betrieb";

/**
 * „Wann kann ich losfahren?“ in drei Zahlen: Bearbeitung, mit vorhandenen Schildern
 * sofort, neue Schilder von uns per Post. So hält niemand die Postlaufzeit für den
 * Normalfall – und wer Schilder mitbestellt, plant die erste Fahrt nicht zu früh.
 * Alle Werte kommen aus config/betrieb.json (über lib/betrieb.ts).
 */
export default function KennzeichenHinweis({
  className = "",
  bedingung = KENNZEICHEN_HINWEIS.bedingung,
}: {
  className?: string;
  /** Letzte Zeile (Bezug der Zeitangaben); ohne Angabe „… innerhalb unserer Servicezeiten“. */
  bedingung?: string;
}) {
  const zellen = [
    { label: "Bearbeitung", wert: `meist ${ZEIT.zulassung}` },
    { label: "Mit vorhandenen Schildern", wert: "sofort losfahren" },
    { label: "Neue Schilder von uns per Post", wert: `meist ${ZEIT.kennzeichen}` },
  ];
  return (
    <aside
      aria-label="Wann Sie losfahren können"
      className={`rounded-[var(--radius-card)] border border-line bg-canvas p-5 sm:p-7 ${className}`}
    >
      <p className="font-display text-[1.1875rem] font-semibold leading-snug text-navy">
        {KENNZEICHEN_HINWEIS.title}
      </p>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {zellen.map(({ label, wert }) => (
          <div key={label} className="border-t-2 border-navy pt-2.5">
            <dt className="text-sm leading-snug text-ink-600">{label}</dt>
            <dd className="mt-0.5 font-display text-[1.1875rem] font-bold leading-tight text-navy sm:text-[1.3125rem]">
              {wert}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 max-w-[52em]">
        <p className="text-[0.96875rem] leading-relaxed text-ink-700">
          {KENNZEICHEN_HINWEIS.fahren} {KENNZEICHEN_HINWEIS.vorhanden} {KENNZEICHEN_HINWEIS.eilig}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-600">{bedingung}</p>
      </div>
    </aside>
  );
}
