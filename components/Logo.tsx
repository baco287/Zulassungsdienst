import { site } from "@/lib/site";

/**
 * Logo von KFZ-Zulassungsprofis („Das Wortschild“, Dezember 2026).
 *
 * „KFZ“ steht im Kennzeichen, dahinter läuft „Zulassungsprofis“ weiter: Der Name selbst ist
 * das Logo. Das Schild ist ein Vektor (dieselben Formen wie in assets/brand/logo-formen.json),
 * der Name wird in Archivo gesetzt, der Schrift der ganzen Website. Dateien für Symbole, Mails
 * und Vorschaubilder erzeugt scripts/build-logo.sh.
 */

export const logoColors = {
  navy: "#04183f",
  blue: "#0058f8",
} as const;

/** Das Schild allein, Seitenverhältnis 233 : 137. */
export function LogoMark({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  // Auf dunklem Grund bekommt das Schild einen hellen Rand, damit es sich abhebt.
  const rahmen = tone === "dark" ? "#ffffff" : logoColors.navy;
  return (
    <svg viewBox="0 0 233 137" className={className} xmlns="http://www.w3.org/2000/svg" aria-hidden focusable="false">
      <rect width="233" height="137" rx="20" fill={rahmen} />
      <rect x="8.5" y="8.5" width="216" height="120" rx="11.5" fill="#ffffff" />
      {/* Blauer Streifen: links gerundet wie das weiße Feld, als Pfad (keine clipPath-ID, die
          doppelt vorkäme, wenn das Logo mehrfach auf der Seite steht) */}
      <path d="M20 8.5h8.5v120H20A11.5 11.5 0 0 1 8.5 117V20A11.5 11.5 0 0 1 20 8.5Z" fill={logoColors.blue} />
      {/* KFZ */}
      <path
        d="M50.3 102.8L50.3 34.1L65.3 34.1L65.3 65.1L85.4 34.1L102.1 34.1L83.2 62.6L102.7 102.8L85.8 102.8L73.1 75.2L65.3 84.4L65.3 102.8ZM110.3 102.8L110.3 34.1L150.5 34.1L150.5 46.6L125.3 46.6L125.3 63.5L146.9 63.5L146.9 76.1L125.3 76.1L125.3 102.8ZM153.1 102.8L153.1 96.6L180.8 46.6L155 46.6L155 34.1L201.3 34.1L201.3 40.3L173.5 90.2L202 90.2L202 102.8Z"
        fill={logoColors.navy}
      />
    </svg>
  );
}

/** Alle Maße hängen an der Schriftgröße (1 em = Größe des Namens), das Verhältnis bleibt immer gleich. */
export default function Logo({
  tone = "light",
  className = "text-[1.25rem] min-[340px]:text-[1.3125rem] min-[360px]:text-[1.375rem] min-[400px]:text-[1.5rem] sm:text-[1.625rem] min-[1180px]:text-[1.5rem] xl:text-[1.75rem]",
}: {
  /** "light" = auf hellem Grund, "dark" = auf Logo-Blau oder Navy. */
  tone?: "light" | "dark";
  /** Schriftgröße des Logos */
  className?: string;
}) {
  return (
    <span translate="no" className={`inline-flex items-center gap-[0.24em] ${className}`}>
      <span className="sr-only">{site.name}</span>
      <LogoMark tone={tone} className="h-[1.37em] w-auto shrink-0" />
      {/* feste Breite: Solange die Schrift noch lädt, verschiebt sich im Kopf nichts */}
      <span aria-hidden className={`logo-wort w-[6.53em] whitespace-nowrap ${tone === "dark" ? "text-white" : "text-[#04183f]"}`}>
        Zulassungsprofis
      </span>
    </span>
  );
}
