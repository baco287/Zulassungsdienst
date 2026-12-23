import { site } from "@/lib/site";

/**
 * Einheitlicher Hinweis „privater Zulassungsdienst, keine Behörde“ im Hauptinhalt
 * (docs/seo/compliance-findings.md, B-03). Gestaltung wie auf den Behördenseiten.
 */
export default function BehoerdenHinweis({ className = "", schlicht = false }: {
  className?: string;
  /** Nur Text, ohne Linien. */
  schlicht?: boolean;
}) {
  return (
    <p className={`text-[0.9375rem] leading-relaxed text-ink-700 ${schlicht ? "" : "border-y border-line py-3.5"} ${className}`}>
      <strong className="font-semibold text-navy">Hinweis: </strong>
      {site.name} ist ein privater Zulassungsdienst und keine Behörde. Über Ihren Antrag entscheidet die zuständige Zulassungsbehörde.
    </p>
  );
}
