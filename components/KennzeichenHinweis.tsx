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
  vorhanden = KENNZEICHEN_HINWEIS.vorhanden,
}: {
  className?: string;
  /** Letzte Zeile (Bezug der Zeitangaben); ohne Angabe „… innerhalb unserer Servicezeiten“. */
  bedingung?: string;
  /** Satz zu vorhandenen Schildern, wenn das allgemeine Beispiel (Ummeldung) nicht zur Seite passt. */
  vorhanden?: string;
}) {
  const zellen = [
    { label: "Bearbeitung", wert: `meist ${ZEIT.zulassung}` },
    { label: "Mit vorhandenen Schildern", wert: "sofort losfahren" },
    { label: "Neue Schilder von uns per Post", wert: `meist ${ZEIT.kennzeichen}` },
  ];
  return (
    <aside
      aria-label="Wann Sie losfahren können"
      className={`kachel ${className}`}
    >
      <p className="font-display text-[1.125rem] font-bold leading-snug text-navy">
        {KENNZEICHEN_HINWEIS.title}
      </p>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {zellen.map(({ label, wert }) => (
          <div key={label}>
            <dt className="text-sm leading-snug text-ink-600">{label}</dt>
            <dd className="mt-1 text-[1.25rem] font-bold leading-snug text-brand-700">
              {wert}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 max-w-[52em]">
        <p className="text-[0.96875rem] leading-relaxed text-ink-700">
          {KENNZEICHEN_HINWEIS.fahren} {vorhanden} {KENNZEICHEN_HINWEIS.eilig}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-600">{bedingung}</p>
      </div>
    </aside>
  );
}
