import { site } from "@/lib/site";
import { euroRange, officialFees } from "@/lib/pricing";

/** Amtliche Beschreibung des Online-Wegs bei der Behörde (Bundesministerium für Verkehr). */
const AMTLICHER_WEG = "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html";

/** Leistungen, die es auch im Online-Portal der Behörde gibt: dort erscheint der Hinweis auf den amtlichen Weg. */
export function amtlicherWegFuer(slug: string): "zulassung" | "abmeldung" | undefined {
  if (slug === "abmeldung") return "abmeldung";
  return ["neuzulassung", "ummeldung", "wiederzulassung", "halterwechsel"].includes(slug) ? "zulassung" : undefined;
}

/**
 * Einheitlicher Hinweis „privater Zulassungsdienst, keine Behörde“ im Hauptinhalt
 * (docs/seo/compliance-findings.md, B-03). Gestaltung wie auf den Behördenseiten.
 *
 * Mit `amtlich` nennt der Hinweis zusätzlich den Weg direkt bei der Behörde samt amtlicher Gebühr
 * und verlinkt die amtliche Beschreibung. Das gehört auf jede Seite, auf die eine Anzeige führt.
 */
export default function BehoerdenHinweis({ className = "", schlicht = false, amtlich }: {
  className?: string;
  /** Nur Text, ohne Linien. */
  schlicht?: boolean;
  /** Weg bei der Behörde dazu nennen: Zulassungsvorgang oder Abmeldung. */
  amtlich?: "zulassung" | "abmeldung";
}) {
  const gebuehr = amtlich === "abmeldung" ? officialFees.deregistrationOnline : officialFees.onlineRegistration;
  return (
    <p className={`text-[0.9375rem] leading-relaxed text-ink-700 ${schlicht ? "" : "border-y border-line py-3.5"} ${className}`}>
      <strong className="font-semibold text-navy">Hinweis: </strong>
      {site.name} ist ein privater Zulassungsdienst und keine Behörde. Über Ihren Antrag entscheidet die zuständige Zulassungsbehörde.
      {amtlich && (
        <>
          {" "}
          Sie können den Antrag auch selbst im{" "}
          <a href={AMTLICHER_WEG} target="_blank" rel="noopener noreferrer" className="link font-semibold">
            Online-Portal Ihrer Zulassungsbehörde (i-Kfz)
          </a>{" "}
          stellen. Dort zahlen Sie nur die amtliche Gebühr, {gebuehr[0] === gebuehr[1] ? "" : "je nach Behörde "}
          {euroRange(gebuehr)}
          {amtlich === "zulassung" ? ", und weisen sich elektronisch aus, zum Beispiel mit dem Online-Ausweis." : "."}
        </>
      )}
    </p>
  );
}

/** Kurze Zeile direkt unter der Hauptüberschrift: ohne Scrollen sichtbar, auch am Handy. */
export function KeineBehoerde({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[0.9375rem] font-semibold text-ink-700 ${className}`}>
      Privater Zulassungsdienst, keine Behörde.
    </p>
  );
}
